(function(){
const { Wordmark, Button, IconButton, Icon, Badge } = window.CincyDCDesignSystem_7cf537;

function NavBar({ route, go }) {
  const links = [["home", "Home"], ["events", "Events"], ["join", "Join"]];
  return (
    <header style={{ position: "sticky", top: 0, zIndex: 30, background: "rgba(4,7,5,.86)", backdropFilter: "var(--blur-veil)", borderBottom: "1px solid var(--border-subtle)" }}>
      <div style={{ maxWidth: "var(--max-width)", margin: "0 auto", padding: "0 var(--gutter)", height: 64, display: "flex", alignItems: "center", gap: "var(--space-7)" }}>
        <span style={{ cursor: "pointer" }} onClick={() => go("home")}><Wordmark size={20} showCaret={false} /></span>
        <nav style={{ display: "flex", gap: "var(--space-6)", flex: 1 }}>
          {links.map(([k, label]) => (
            <button key={k} onClick={() => go(k)} style={{ background: "none", border: "none", cursor: "pointer", padding: "4px 0",
              font: "var(--type-label)", letterSpacing: "var(--tracking-caps)", textTransform: "uppercase",
              color: route === k ? "var(--accent)" : "var(--text-faint)", borderBottom: "1px solid " + (route === k ? "var(--accent)" : "transparent") }}>{label}</button>
          ))}
        </nav>
        <IconButton name="github" label="GitHub" />
        <IconButton name="message-square" label="Discord" />
        <Button size="sm" onClick={() => go("join")}>Join</Button>
      </div>
    </header>
  );
}

function Footer() {
  return (
    <footer style={{ borderTop: "1px solid var(--border-subtle)", background: "var(--surface-base)", marginTop: "var(--space-10)" }}>
      <div style={{ maxWidth: "var(--max-width)", margin: "0 auto", padding: "var(--space-8) var(--gutter)", display: "flex", gap: "var(--space-9)", flexWrap: "wrap" }}>
        <div style={{ flex: 1, minWidth: 240, display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
          <Wordmark size={22} tagline="DEF CON GROUP · CINCINNATI" />
          <p style={{ margin: 0, font: "var(--type-small)", color: "var(--text-faint)", maxWidth: "42ch" }}>
            A non-profit security user group. Monthly meetups, an annual CTF, and a room full of people who will answer your question.
          </p>
        </div>
        {[["Chapter", ["Meetups", "CTF", "Code of conduct", "Bylaws"]], ["Elsewhere", ["Discord", "GitHub", "Mailing list", "Mastodon"]]].map(([h, items]) => (
          <div key={h} style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)", minWidth: 150 }}>
            <span style={{ font: "var(--type-label)", letterSpacing: "var(--tracking-caps)", textTransform: "uppercase", color: "var(--text-faint)" }}>{h}</span>
            {items.map(i => <a key={i} href="#" style={{ font: "var(--type-small)", color: "var(--text-muted)", border: "none" }}>{i}</a>)}
          </div>
        ))}
      </div>
      <div style={{ borderTop: "1px solid var(--border-subtle)", padding: "var(--space-4) var(--gutter)", maxWidth: "var(--max-width)", margin: "0 auto", font: "var(--type-label)", fontSize: "var(--text-2xs)", letterSpacing: "var(--tracking-wide)", color: "var(--text-faint)", display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
        <span>501(c)(3) pending · Cincinnati, Ohio</span>
        <span>Not affiliated with DEF CON, LLC beyond the DC Groups program.</span>
      </div>
    </footer>
  );
}

function Section({ label, title, children, style }) {
  return (
    <section style={{ maxWidth: "var(--max-width)", margin: "0 auto", padding: "var(--space-9) var(--gutter) 0", ...style }}>
      {label && <div style={{ font: "var(--type-label)", letterSpacing: "var(--tracking-caps)", textTransform: "uppercase", color: "var(--accent-text)", marginBottom: "var(--space-4)" }}>{"// " + label}</div>}
      {title && <h2 style={{ font: "var(--type-h2)", marginBottom: "var(--space-6)" }}>{title}</h2>}
      {children}
    </section>
  );
}

Object.assign(window, { NavBar, Footer, Section });
})();
