import MarkdownPage from '../components/MarkdownPage'
import conduct from '../content/code-of-conduct.md?raw'

export default function Conduct() {
  return <MarkdownPage label="code of conduct" markdown={conduct} />
}
