import { redirect } from 'next/navigation'

// The test chat now lives on the Chatbot page
export default function ChatDemoPage() {
  redirect('/dashboard/chatbot')
}
