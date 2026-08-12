(function(){
const { Button, Badge, Tag, Card, Terminal, Icon } = window.CincyDCDesignSystem_7cf537;

function HomeScreen({ go, onRsvp }) {
  const { events, archive } = window.CDC_DATA;
  const next = events[0];
  return (
    <>
      <div style={{ position: "relative", borderBottom: "1px solid var(--border-subtle)", backgroundImage: "var(--texture-grid)", backgroundSize: "var(--texture-grid-size)" }}>
        <div style={{ maxWidth: "var(--max-width)", margin: "0 auto", padding: "var(--space-10) var(--gutter)", display: "grid", gridTemplateColumns: "1.15fr 1fr", gap: "var(--space-9)", alignItems: "center" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-6)", alignItems: "flex-start" }}>
            <Badge tone="danger" dot>Next meetup tonight · 19:00</Badge>
            <h1 style={{ font: "var(--type-display)", fontSize: "var(--text-4xl)", margin: 0 }}>
              Cincinnati's <span style={{ color: "var(--accent)" }}>DEF CON</span> group.
            </h1>
            <p style={{ margin: 0, font: "var(--type-body)", color: "var(--text-muted)", maxWidth: "48ch" }}>
              Monthly meetups for anyone who takes things apart — professionals, students, and the curious.
              Free, open to the public, and no one cares what you don't know yet.
            </p>
            <div style={{ display: "flex", gap: "var(--space-4)" }}>
              <Button size="lg" onClick={onRsvp} prefix={<Icon name="terminal" size={15} />}>RSVP for #042</Button>
              <Button size="lg" variant="secondary" onClick={() => go("events")}>See all events</Button>
            </div>
          </div>
          <Terminal title="cincydc@dc513:~" lines={[
            { text: "whoami" },
            { text: "def con group 513 — cincinnati, ohio", prompt: false, tone: "muted" },
            { text: "cat next_meetup" },
            { text: "#042 · thu 19:00 · union hall, otr", prompt: false, tone: "accent" },
            { text: "cost --members" },
            { text: "0.00 usd. always.", prompt: false, tone: "muted" }
          ]} />
        </div>
      </div>

      <Section label="next up" title="Meetup #042">
        <Card variant="accent" header={<><span>meetup_042.md</span><Badge tone="danger" dot>Tonight</Badge></>}>
          <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr", gap: "var(--space-7)" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
              <h3 style={{ font: "var(--type-h3)" }}>{next.title}</h3>
              <p style={{ margin: 0, font: "var(--type-small)", color: "var(--text-muted)", maxWidth: "56ch" }}>{next.blurb}</p>
              <div style={{ display: "flex", gap: "var(--space-3)" }}>{next.tags.map(t => <Tag key={t} interactive>{t}</Tag>)}</div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)", borderLeft: "1px solid var(--border-subtle)", paddingLeft: "var(--space-7)" }}>
              {[["calendar", next.date + " · " + next.time], ["map-pin", next.venue], ["users", next.seats], ["banknote", "Free"]].map(([icon, text]) => (
                <div key={text} style={{ display: "flex", alignItems: "center", gap: "var(--space-3)", font: "var(--type-small)", color: "var(--text-muted)" }}>
                  <span style={{ color: "var(--accent)", display: "flex" }}><Icon name={icon} size={14} /></span>{text}
                </div>
              ))}
              <Button block onClick={onRsvp}>RSVP</Button>
            </div>
          </div>
        </Card>
      </Section>

      <Section label="what happens here" title="Three things, every month">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: "var(--space-5)" }}>
          {[["presentation", "A talk", "Someone from the room presents. First-time speakers get a mentor and a dry run."],
            ["wrench", "A lab", "Hands-on: hardware, lockpicks, packet captures. Gear provided when we can."],
            ["flag", "A CTF", "A rolling scoreboard between meetups, plus a 12-hour event every fall."]].map(([icon, title, body]) => (
            <Card key={title}>
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
                <span style={{ color: "var(--accent)", display: "flex" }}><Icon name={icon} size={22} /></span>
                <span style={{ font: "var(--type-h3)", fontSize: "var(--text-lg)" }}>{title}</span>
                <span style={{ font: "var(--type-small)", color: "var(--text-muted)" }}>{body}</span>
              </div>
            </Card>
          ))}
        </div>
      </Section>

      <Section label="archive" title="Recently">
        <Card variant="inset" style={{ padding: 0 }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            {archive.map((a, i) => (
              <div key={a.id} style={{ display: "flex", alignItems: "center", gap: "var(--space-5)", padding: "var(--space-4) var(--space-5)", borderTop: i ? "1px solid var(--border-subtle)" : "none", font: "var(--type-small)" }}>
                <span style={{ color: "var(--accent-text)", width: 44 }}>#{a.id}</span>
                <span style={{ flex: 1, color: "var(--text-body)" }}>{a.title}</span>
                <span style={{ color: "var(--text-faint)" }}>{a.speaker}</span>
                <span style={{ color: "var(--text-faint)", width: 60, textAlign: "right" }}>{a.date}</span>
              </div>
            ))}
          </div>
        </Card>
      </Section>
    </>
  );
}
window.HomeScreen = HomeScreen;
})();
