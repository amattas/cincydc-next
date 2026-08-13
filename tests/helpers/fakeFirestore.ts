// TEST DOUBLE — not a Firestore emulator.
//
// A hand-written in-memory stand-in for the small slice of
// `firebase-admin/firestore` that functions/src/logic/{voting,elections,audit}
// actually touches. It exists because the real Admin SDK cannot be loaded in
// this sandbox (gRPC's `call-credentials` module is read-denied), so the
// election-integrity logic would otherwise have no unit coverage at all.
//
// What it does NOT reproduce, and what therefore stays unverified here:
//   * Transaction isolation. Reads hit the live store; there is no snapshot,
//     no serialisability, and no contention detection between overlapping
//     transactions.
//   * Automatic retry. Real Firestore re-runs a transaction body on contention
//     (up to 5 times); this double runs the body exactly once, so "the retry
//     eventually succeeds/aborts" is not testable here.
//   * Query semantics beyond simple field comparisons, index requirements,
//     document/transaction size limits, field paths, sentinels
//     (FieldValue.serverTimestamp/increment), and typed converters.
//   * Firestore security rules. The Admin SDK bypasses them anyway; the rules
//     are covered by the emulator-gated suite in tests/rules/.
//
// Preconditions that ARE faithful, because the tests depend on them:
//   * `create` fails with an ALREADY_EXISTS-shaped error when the document
//     exists, and that precondition is evaluated at COMMIT time, not when the
//     write is buffered — which is what lets a test simulate a vote landing
//     between the transaction's read and its write.
//   * `update` fails with a NOT_FOUND-shaped error on a missing document.
//   * A transaction's buffered writes are applied atomically: if any write
//     fails its precondition, none of them are applied.
//
// The emulator-gated rules suite plus a real emulator run remain the authority
// on anything concurrency-, rules- or index-related.

export type DocData = Record<string, unknown>

export class FakeFirestoreError extends Error {
  readonly code: number
  readonly status: string

  constructor(code: number, status: string, detail: string) {
    super(`${code} ${status}: ${detail}`)
    this.name = 'FakeFirestoreError'
    this.code = code
    this.status = status
  }
}

const alreadyExists = (path: string) =>
  new FakeFirestoreError(6, 'ALREADY_EXISTS', `Document already exists: ${path}`)
const notFound = (path: string) =>
  new FakeFirestoreError(5, 'NOT_FOUND', `No document to update: ${path}`)

export interface FakeFirestoreOptions {
  /**
   * Called after a transaction body resolves but BEFORE its buffered writes
   * commit. Mutate the store here to simulate another writer landing between
   * this transaction's reads and its commit.
   */
  onBeforeCommit?: (db: FakeFirestore) => void
  /** Return true to make any write to `path` throw, simulating a failed write. */
  failWrites?: (path: string) => boolean
}

type FilterOp = '==' | '<' | '<=' | '>' | '>='

interface Filter {
  field: string
  op: FilterOp
  value: unknown
}

function clone<T>(value: T): T {
  return structuredClone(value)
}

function compare(left: unknown, right: unknown, op: FilterOp): boolean {
  if (op === '==') {
    return left === right
  }
  if (typeof left !== typeof right || (typeof left !== 'number' && typeof left !== 'string')) {
    return false
  }
  const a = left as number | string
  const b = right as number | string
  switch (op) {
    case '<':
      return a < b
    case '<=':
      return a <= b
    case '>':
      return a > b
    case '>=':
      return a >= b
  }
}

export class FakeDocumentSnapshot {
  constructor(
    readonly id: string,
    readonly ref: FakeDocumentReference,
    private readonly stored: DocData | undefined,
  ) {}

  get exists(): boolean {
    return this.stored !== undefined
  }

  data(): DocData | undefined {
    return this.stored === undefined ? undefined : clone(this.stored)
  }

  /** Top-level field read only; nested `a.b` paths are not supported. */
  get(field: string): unknown {
    return this.stored === undefined ? undefined : clone(this.stored[field])
  }
}

export class FakeQuerySnapshot {
  constructor(readonly docs: FakeDocumentSnapshot[]) {}

  get size(): number {
    return this.docs.length
  }

  get empty(): boolean {
    return this.docs.length === 0
  }
}

export class FakeQuery {
  constructor(
    protected readonly db: FakeFirestore,
    readonly path: string,
    protected readonly filters: Filter[] = [],
    protected readonly max: number | undefined = undefined,
  ) {}

  where(field: string, op: FilterOp, value: unknown): FakeQuery {
    return new FakeQuery(this.db, this.path, [...this.filters, { field, op, value }], this.max)
  }

  limit(count: number): FakeQuery {
    return new FakeQuery(this.db, this.path, this.filters, count)
  }

  get(): Promise<FakeQuerySnapshot> {
    return Promise.resolve(this.snapshot())
  }

  /** Synchronous read used by both `get()` and the transaction's `get()`. */
  snapshot(): FakeQuerySnapshot {
    const matched = this.db
      .idsIn(this.path)
      .map((id) => ({ id, data: this.db.read(`${this.path}/${id}`) as DocData }))
      .filter((entry) =>
        this.filters.every((filter) => compare(entry.data[filter.field], filter.value, filter.op)),
      )
      .slice(0, this.max ?? Infinity)
      .map(
        (entry) =>
          new FakeDocumentSnapshot(
            entry.id,
            new FakeDocumentReference(this.db, `${this.path}/${entry.id}`, entry.id),
            entry.data,
          ),
      )
    return new FakeQuerySnapshot(matched)
  }
}

export class FakeCollectionReference extends FakeQuery {
  doc(id?: string): FakeDocumentReference {
    const docId = id ?? this.db.nextAutoId()
    return new FakeDocumentReference(this.db, `${this.path}/${docId}`, docId)
  }

  async add(data: DocData): Promise<FakeDocumentReference> {
    const ref = this.doc()
    await ref.create(data)
    return ref
  }
}

export class FakeDocumentReference {
  constructor(
    private readonly db: FakeFirestore,
    readonly path: string,
    readonly id: string,
  ) {}

  collection(name: string): FakeCollectionReference {
    return new FakeCollectionReference(this.db, `${this.path}/${name}`)
  }

  get(): Promise<FakeDocumentSnapshot> {
    return Promise.resolve(new FakeDocumentSnapshot(this.id, this, this.db.read(this.path)))
  }

  create(data: DocData): Promise<void> {
    this.db.applyWrites([{ kind: 'create', path: this.path, data }])
    return Promise.resolve()
  }

  update(data: DocData): Promise<void> {
    this.db.applyWrites([{ kind: 'update', path: this.path, data }])
    return Promise.resolve()
  }
}

export interface BufferedWrite {
  kind: 'create' | 'update' | 'set'
  path: string
  data: DocData
}

export class FakeTransaction {
  private readonly writes: BufferedWrite[] = []

  constructor(private readonly db: FakeFirestore) {}

  get(target: FakeDocumentReference): Promise<FakeDocumentSnapshot>
  get(target: FakeQuery): Promise<FakeQuerySnapshot>
  get(
    target: FakeDocumentReference | FakeQuery,
  ): Promise<FakeDocumentSnapshot | FakeQuerySnapshot> {
    return target instanceof FakeDocumentReference
      ? target.get()
      : Promise.resolve(target.snapshot())
  }

  getAll(...refs: FakeDocumentReference[]): Promise<FakeDocumentSnapshot[]> {
    return Promise.all(refs.map((ref) => ref.get()))
  }

  create(ref: FakeDocumentReference, data: DocData): FakeTransaction {
    this.writes.push({ kind: 'create', path: ref.path, data })
    return this
  }

  update(ref: FakeDocumentReference, data: DocData): FakeTransaction {
    this.writes.push({ kind: 'update', path: ref.path, data })
    return this
  }

  set(ref: FakeDocumentReference, data: DocData): FakeTransaction {
    this.writes.push({ kind: 'set', path: ref.path, data })
    return this
  }

  /** Internal: called by runTransaction once the body has resolved. */
  commit(): void {
    this.db.applyWrites(this.writes)
  }
}

export class FakeFirestore {
  private readonly store = new Map<string, DocData>()
  private autoId = 0

  constructor(
    seed: Record<string, DocData> = {},
    private readonly options: FakeFirestoreOptions = {},
  ) {
    for (const [path, data] of Object.entries(seed)) {
      this.store.set(path, clone(data))
    }
  }

  collection(name: string): FakeCollectionReference {
    return new FakeCollectionReference(this, name)
  }

  async runTransaction<T>(body: (tx: FakeTransaction) => Promise<T>): Promise<T> {
    const tx = new FakeTransaction(this)
    const result = await body(tx)
    // Contention hook: another writer lands between the body's reads and the
    // commit. Real Firestore would abort and retry here; this double commits
    // once and lets the write preconditions decide.
    this.options.onBeforeCommit?.(this)
    tx.commit()
    return result
  }

  // ---- store access, used by the refs above and directly by tests ----------

  read(path: string): DocData | undefined {
    const stored = this.store.get(path)
    return stored === undefined ? undefined : clone(stored)
  }

  /** Direct write, bypassing preconditions and hooks — for seeding only. */
  put(path: string, data: DocData): void {
    this.store.set(path, clone(data))
  }

  /** Document ids directly under `collectionPath`, in insertion order. */
  idsIn(collectionPath: string): string[] {
    const prefix = `${collectionPath}/`
    return [...this.store.keys()]
      .filter((path) => path.startsWith(prefix) && !path.slice(prefix.length).includes('/'))
      .map((path) => path.slice(prefix.length))
  }

  pathsUnder(prefix: string): string[] {
    return [...this.store.keys()].filter((path) => path.startsWith(prefix)).sort()
  }

  dump(): Record<string, DocData> {
    return Object.fromEntries([...this.store.entries()].map(([path, data]) => [path, clone(data)]))
  }

  nextAutoId(): string {
    this.autoId += 1
    return `auto-${this.autoId}`
  }

  /**
   * Applies a batch atomically: every precondition (and the failWrites hook) is
   * checked before anything is stored.
   */
  applyWrites(writes: readonly BufferedWrite[]): void {
    for (const write of writes) {
      if (this.options.failWrites?.(write.path)) {
        throw new FakeFirestoreError(13, 'INTERNAL', `Write rejected by test hook: ${write.path}`)
      }
      if (write.kind === 'create' && this.store.has(write.path)) {
        throw alreadyExists(write.path)
      }
      if (write.kind === 'update' && !this.store.has(write.path)) {
        throw notFound(write.path)
      }
    }
    for (const write of writes) {
      const existing = write.kind === 'update' ? (this.store.get(write.path) ?? {}) : {}
      this.store.set(write.path, clone({ ...existing, ...write.data }))
    }
  }
}

/**
 * The logic modules take a `Firestore`; this double implements only the slice
 * they use, so the cast is the point at which we assert "close enough".
 */
export function createFakeFirestore(
  seed?: Record<string, DocData>,
  options?: FakeFirestoreOptions,
): FakeFirestore {
  return new FakeFirestore(seed, options)
}
