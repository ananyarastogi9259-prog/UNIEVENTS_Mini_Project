import { Link } from 'react-router-dom'
import { ArrowLeft, Compass } from 'lucide-react'
export default function NotFoundPage(){return <main className="not-found"><span className="empty-icon"><Compass size={24}/></span><h1>Looks like a quiet corner.</h1><p>That page isn’t here. Let’s get you back to the good stuff.</p><Link className="button button-primary" to="/">Back to UniEvents <ArrowLeft size={16}/></Link></main>}
