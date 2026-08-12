import MarkdownPage from '../components/MarkdownPage'
import faq from '../content/faq.md?raw'

export default function Faq() {
  return <MarkdownPage label="faq" markdown={faq} />
}
