(function(){
const { Card, Field, Input, Textarea, Select, Checkbox, Radio, Button, Badge, Icon, Terminal } = window.CincyDCDesignSystem_7cf537;

function JoinScreen({ onSubmit }) {
  const [role, setRole] = React.useState("pro");
  const [list, setList] = React.useState(true);
  const [coc, setCoc] = React.useState(false);
  return (
    <div style={{ maxWidth: "var(--max-width)", margin: "0 auto", padding: "var(--space-8) var(--gutter) 0", display: "grid", gridTemplateColumns: "1.1fr .9fr", gap: "var(--space-8)", alignItems: "start" }}>
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-6)" }}>
        <h1 style={{ font: "var(--type-h1)" }}>Join the chapter</h1>
        <p style={{ margin: 0, font: "var(--type-body)", color: "var(--text-muted)", maxWidth: "54ch" }}>
          There's no membership fee and no vetting. This form just gets you on the list so you know when we meet.
        </p>
        <Card header={<span>join.sh</span>}>
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-5)" }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "var(--space-5)" }}>
              <Field label="Handle" required hint="What we'll call you"><Input icon="user" placeholder="n0ct1s" /></Field>
              <Field label="Email" required><Input icon="mail" placeholder="you@example.com" /></Field>
            </div>
            <Field label="You are">
              <div style={{ display: "flex", gap: "var(--space-6)", flexWrap: "wrap" }}>
                {[["pro", "Working in tech/security"], ["college", "College student"], ["hs", "High school student"]].map(([v, l]) => (
                  <Radio key={v} name="role" value={v} checked={role === v} onChange={() => setRole(v)} label={l} />
                ))}
              </div>
            </Field>
            {role === "hs" && (
              <div style={{ display: "flex", gap: "var(--space-3)", padding: "var(--space-4)", background: "var(--info-wash)", border: "1px solid var(--info)", borderRadius: "var(--radius-1)", font: "var(--type-small)", fontSize: "var(--text-xs)", color: "var(--info)" }}>
                <Icon name="info" size={14} />Under 18? Bring a parent or guardian to your first meetup — venue rule, not ours.
              </div>
            )}
            <Field label="Interested in"><Select options={["everything", "appsec", "hardware / rf", "physical security", "ctf + tooling", "blue team / dfir"]} /></Field>
            <Field label="Anything you want to learn or teach?"><Textarea rows={3} placeholder="i want to break my own smart lock" /></Field>
            <Checkbox checked={list} onChange={e => setList(e.target.checked)} label="Put me on the mailing list" description="One mail a month, the week before we meet." />
            <Checkbox checked={coc} onChange={e => setCoc(e.target.checked)} label="I've read the code of conduct" description="Short version: don't be a jerk, don't touch what isn't yours." />
            <Button block size="lg" disabled={!coc} onClick={onSubmit}>Sign me up</Button>
          </div>
        </Card>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-5)" }}>
        <Terminal title="cincydc@dc513:~" caret={false} lines={[
          { text: "stat chapter" },
          { text: "members     412", prompt: false, tone: "muted" },
          { text: "meetups     42", prompt: false, tone: "muted" },
          { text: "cost        free", prompt: false, tone: "accent" }
        ]} />
        <Card header={<span>what to expect</span>}>
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
            {[["calendar", "Third Thursday", "Doors 18:30, talk at 19:00."],
              ["map-pin", "Union Hall, OTR", "1311 Vine St. Free garage parking after 18:00."],
              ["shield", "No pressure", "Watching quietly for six months is a totally normal way to participate."]].map(([icon, t, b]) => (
              <div key={t} style={{ display: "flex", gap: "var(--space-4)" }}>
                <span style={{ color: "var(--accent)", display: "flex", marginTop: 2 }}><Icon name={icon} size={16} /></span>
                <span style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                  <span style={{ font: "var(--type-small)" }}>{t}</span>
                  <span style={{ font: "var(--type-small)", fontSize: "var(--text-xs)", color: "var(--text-faint)" }}>{b}</span>
                </span>
              </div>
            ))}
          </div>
        </Card>
        <div style={{ display: "flex", gap: "var(--space-3)", flexWrap: "wrap" }}>
          <Badge tone="accent">501(c)(3) pending</Badge><Badge tone="info">All ages</Badge><Badge>No fee</Badge>
        </div>
      </div>
    </div>
  );
}
window.JoinScreen = JoinScreen;
})();
