(function(){
const { Tabs, Card, Badge, Tag, Button, Input, Switch, Icon } = window.CincyDCDesignSystem_7cf537;

function EventsScreen({ onRsvp }) {
  const { events, archive } = window.CDC_DATA;
  const [tab, setTab] = React.useState("up");
  const [q, setQ] = React.useState("");
  const [showPast, setShowPast] = React.useState(false);
  const list = events.filter(e => (tab !== "ctf" || e.tags.includes("ctf")) && (e.title + e.tags.join(" ")).toLowerCase().includes(q.toLowerCase()));
  const tones = { tonight: "danger", open: "accent", waitlist: "warn" };
  return (
    <div style={{ maxWidth: "var(--max-width)", margin: "0 auto", padding: "var(--space-8) var(--gutter) 0" }}>
      <h1 style={{ font: "var(--type-h1)", marginBottom: "var(--space-6)" }}>Events</h1>
      <div style={{ display: "flex", alignItems: "center", gap: "var(--space-5)", marginBottom: "var(--space-6)" }}>
        <div style={{ width: 280 }}><Input icon="search" placeholder="search talks, labs, ctfs" value={q} onChange={e => setQ(e.target.value)} /></div>
        <Switch checked={showPast} onChange={e => setShowPast(e.target.checked)} label="Show archive" />
      </div>
      <Tabs items={[{ value: "up", label: "Upcoming", count: events.length }, { value: "ctf", label: "CTF", count: 1 }, { value: "talks", label: "Call for talks" }]} value={tab} onChange={setTab} style={{ marginBottom: "var(--space-6)" }} />
      {tab === "talks" ? (
        <Card variant="accent"><div style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)", alignItems: "flex-start" }}>
          <h3 style={{ font: "var(--type-h3)" }}>Got 20 minutes of something?</h3>
          <p style={{ margin: 0, font: "var(--type-small)", color: "var(--text-muted)", maxWidth: "60ch" }}>We take talks from anyone, including first-timers and students. Half-baked is fine — that's what the room is for.</p>
          <Button variant="secondary">Pitch a talk</Button>
        </div></Card>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
          {list.map(e => (
            <Card key={e.id} interactive header={<><span>meetup_{e.id}.md</span><Badge tone={tones[e.state]} dot={e.state === "tonight"}>{e.state}</Badge></>}>
              <div style={{ display: "flex", gap: "var(--space-7)", alignItems: "flex-start" }}>
                <div style={{ width: 120, flex: "0 0 auto", display: "flex", flexDirection: "column", gap: 4, borderRight: "1px solid var(--border-subtle)", paddingRight: "var(--space-5)" }}>
                  <span style={{ font: "var(--type-label)", color: "var(--accent)" }}>{e.date}</span>
                  <span style={{ font: "var(--type-small)", color: "var(--text-faint)" }}>{e.time}</span>
                </div>
                <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
                  <span style={{ font: "var(--type-h3)", fontSize: "var(--text-lg)" }}>{e.title}</span>
                  <span style={{ font: "var(--type-small)", color: "var(--text-muted)", maxWidth: "62ch" }}>{e.blurb}</span>
                  <div style={{ display: "flex", gap: "var(--space-3)", alignItems: "center" }}>
                    {e.tags.map(t => <Tag key={t} interactive>{t}</Tag>)}
                    <span style={{ display: "flex", alignItems: "center", gap: 6, font: "var(--type-small)", fontSize: "var(--text-xs)", color: "var(--text-faint)" }}><Icon name="map-pin" size={12} />{e.venue}</span>
                  </div>
                </div>
                <Button variant={e.state === "waitlist" ? "secondary" : "primary"} onClick={onRsvp}>{e.state === "waitlist" ? "Waitlist" : "RSVP"}</Button>
              </div>
            </Card>
          ))}
          {showPast && archive.map(a => (
            <Card key={a.id} variant="inset">
              <div style={{ display: "flex", alignItems: "center", gap: "var(--space-5)", font: "var(--type-small)", color: "var(--text-muted)" }}>
                <span style={{ color: "var(--accent-text)" }}>#{a.id}</span><span style={{ flex: 1 }}>{a.title}</span><span style={{ color: "var(--text-faint)" }}>{a.speaker} · {a.date}</span>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
window.EventsScreen = EventsScreen;
})();
