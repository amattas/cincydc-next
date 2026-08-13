import { useState, type CSSProperties, type FormEvent } from 'react'
import { AuthPending, ErrorLine, Page } from '../components/PageShell'
import { StatusBadge } from '../components/StatusBadge'
import { Button } from '../ds/components/core/Button'
import { Card } from '../ds/components/core/Card'
import { Tag } from '../ds/components/core/Tag'
import { Field } from '../ds/components/forms/Field'
import { Input } from '../ds/components/forms/Input'
import { useAuth } from '../lib/auth'
import { updateOwnContact, useOwnProfile } from '../lib/members'

const READONLY: CSSProperties = {
  font: 'var(--type-small)',
  color: 'var(--text-body)',
}

export default function MemberProfile() {
  const { user } = useAuth()
  const { profile, loading, error, reload } = useOwnProfile()
  const [legalName, setLegalName] = useState('')
  const [street, setStreet] = useState('')
  const [city, setCity] = useState('')
  const [state, setState] = useState('')
  const [zip, setZip] = useState('')
  const [phone, setPhone] = useState('')
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  if (loading) return <AuthPending />

  // Seed the form from the saved profile at the moment editing starts, so a
  // background reload never overwrites what is being typed.
  function startEdit() {
    if (!profile) return
    setLegalName(profile.legalName)
    setStreet(profile.address.street)
    setCity(profile.address.city)
    setState(profile.address.state)
    setZip(profile.address.zip)
    setPhone(profile.phone)
    setNotice(null)
    setSaveError(null)
    setEditing(true)
  }

  async function save(event: FormEvent) {
    event.preventDefault()
    if (!user) return
    setBusy(true)
    setSaveError(null)
    setNotice(null)
    const result = await updateOwnContact(user.uid, {
      legalName: legalName.trim(),
      address: { street: street.trim(), city: city.trim(), state: state.trim(), zip: zip.trim() },
      phone: phone.trim(),
    })
    setBusy(false)
    if (result.ok) {
      setEditing(false)
      setNotice('saved.')
      reload()
      return
    }
    setSaveError(result.message)
  }

  return (
    <Page
      label="members"
      title="Your profile"
      intro="Your handle is the only field other members ever see. Everything else reaches the board only, and only because a nonprofit election needs verified members."
    >
      {error && <ErrorLine>{error}</ErrorLine>}
      {profile && (
        <Card header={<span>profile.json</span>} style={{ width: '100%', maxWidth: 640 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 'var(--space-4)',
                flexWrap: 'wrap',
              }}
            >
              <span style={{ font: 'var(--type-h3)', fontSize: 'var(--text-lg)' }}>
                {profile.handle}
              </span>
              <Tag>shared with members</Tag>
              <StatusBadge status={profile.status} />
            </div>
            <Field label="Email" hint="Changing this is a support request for now.">
              <span style={READONLY}>{profile.email || user?.email}</span>
            </Field>
            <Field
              label="Birthdate"
              hint="Set when you applied, and only used for the membership age floor. Changing it is a support request too."
            >
              <span style={READONLY}>{profile.birthdate}</span>
            </Field>

            {editing ? (
              <form
                onSubmit={save}
                aria-label="Edit contact details"
                style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}
              >
                <Field label="Legal name" htmlFor="profile-name" required>
                  <Input
                    id="profile-name"
                    value={legalName}
                    onChange={(e) => setLegalName(e.target.value)}
                  />
                </Field>
                <Field label="Street" htmlFor="profile-street" required>
                  <Input
                    id="profile-street"
                    value={street}
                    onChange={(e) => setStreet(e.target.value)}
                  />
                </Field>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
                    gap: 'var(--space-5)',
                  }}
                >
                  <Field label="City" htmlFor="profile-city" required>
                    <Input
                      id="profile-city"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                    />
                  </Field>
                  <Field label="State" htmlFor="profile-state" required>
                    <Input
                      id="profile-state"
                      value={state}
                      onChange={(e) => setState(e.target.value)}
                    />
                  </Field>
                  <Field label="ZIP" htmlFor="profile-zip" required>
                    <Input id="profile-zip" value={zip} onChange={(e) => setZip(e.target.value)} />
                  </Field>
                </div>
                <Field label="Phone" htmlFor="profile-phone" required>
                  <Input
                    id="profile-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </Field>
                {saveError && <ErrorLine>{saveError}</ErrorLine>}
                <div style={{ display: 'flex', gap: 'var(--space-4)', flexWrap: 'wrap' }}>
                  <Button type="submit" disabled={busy}>
                    Save changes
                  </Button>
                  <Button type="button" variant="ghost" onClick={() => setEditing(false)}>
                    Cancel
                  </Button>
                </div>
              </form>
            ) : (
              <>
                <Field label="Legal name">
                  <span style={READONLY}>{profile.legalName}</span>
                </Field>
                <Field label="Address">
                  <span style={READONLY}>
                    {profile.address.street}, {profile.address.city}, {profile.address.state}{' '}
                    {profile.address.zip}
                  </span>
                </Field>
                <Field label="Phone">
                  <span style={READONLY}>{profile.phone}</span>
                </Field>
                {notice && (
                  <span style={{ font: 'var(--type-small)', color: 'var(--accent-text)' }}>
                    {notice}
                  </span>
                )}
                <div>
                  <Button onClick={startEdit}>Edit contact details</Button>
                </div>
              </>
            )}
          </div>
        </Card>
      )}
    </Page>
  )
}
