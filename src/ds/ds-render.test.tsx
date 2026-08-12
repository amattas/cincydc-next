import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { Badge } from './components/core/Badge'
import { Button } from './components/core/Button'
import { Card } from './components/core/Card'
import { Icon } from './components/core/Icon'
import { IconButton } from './components/core/IconButton'
import { Tag } from './components/core/Tag'
import { Terminal } from './components/core/Terminal'
import { Wordmark } from './components/core/Wordmark'
import { Dialog } from './components/feedback/Dialog'
import { Toast } from './components/feedback/Toast'
import { Tooltip } from './components/feedback/Tooltip'
import { Checkbox } from './components/forms/Checkbox'
import { Field } from './components/forms/Field'
import { Input } from './components/forms/Input'
import { Radio } from './components/forms/Radio'
import { Select } from './components/forms/Select'
import { Switch } from './components/forms/Switch'
import { Textarea } from './components/forms/Textarea'
import { Tabs } from './components/navigation/Tabs'

const cases: [string, ReactElement][] = [
  ['Button', <Button>Join</Button>],
  ['Badge', <Badge tone="accent" dot>Tonight</Badge>],
  ['Card', <Card header={<span>meetup_042.md</span>} footer="footer">body</Card>],
  ['Terminal', <Terminal title="cincydc@dc513:~" lines={['whoami', { text: 'dc513', prompt: false, tone: 'muted' }]} />],
  ['Wordmark', <Wordmark size={24} tagline="DEF CON GROUP · CINCINNATI" />],
  ['Icon', <Icon name="terminal" />],
  ['IconButton', <IconButton name="github" label="GitHub" />],
  ['Tag', <Tag interactive>hardware</Tag>],
  ['Field+Input', <Field label="Handle" hint="lowercase" required><Input icon="user" placeholder="n0ct1s" /></Field>],
  ['Textarea', <Textarea rows={3} placeholder="notes" />],
  ['Checkbox', <Checkbox checked onChange={() => {}} label="Code of conduct" />],
  ['Radio', <Radio name="r" value="a" checked onChange={() => {}} label="Option A" />],
  ['Select', <Select options={['everything', { value: 'appsec', label: 'appsec' }]} />],
  ['Switch', <Switch checked onChange={() => {}} label="Show archive" />],
  ['Tabs', <Tabs items={[{ value: 'up', label: 'Upcoming', count: 4 }, 'archive']} value="up" onChange={() => {}} />],
  ['Dialog', <Dialog open title="rsvp.sh" onClose={() => {}} footer={<Button>Confirm</Button>}>body</Dialog>],
  ['Toast', <Toast tone="success" title="RSVP locked" message="See you Thursday." onClose={() => {}} />],
  ['Tooltip', <Tooltip label="opens in signal"><span>hover me</span></Tooltip>],
]

test.each(cases)('%s renders non-empty DOM', (_name, element) => {
  const { container } = render(element)
  expect(container.innerHTML).not.toBe('')
})
