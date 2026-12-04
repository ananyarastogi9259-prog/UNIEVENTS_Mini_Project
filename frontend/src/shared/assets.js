import aiHackathon from '../assets/images/event_ai_hackathon_1796418233422.jpg'
import culturalFest from '../assets/images/event_cultural_fest_1796418233228.jpg'
import openMic from '../assets/images/event_open_mic_1796418232224.jpg'
import heroConcert from '../assets/images/hero_campus_concert_1796418231577.jpg'
import heroCampus from '../assets/images/hero_modern_campus_1796418231845.jpg'
import shreyaAvatar from '../assets/images/student_avatar_shreya_1796418232701.jpg'

export const ASSETS = {
  aiHackathon,
  culturalFest,
  openMic,
  heroConcert,
  heroCampus,
  shreyaAvatar,
}

export const HERO_SLIDES = [
  {
    id: 'slide-1',
    title: 'Discover Campus Life & Events',
    subtitle: 'AI-matched workshops, fests, and hackathons across your university.',
    image: heroConcert,
    cta: 'Explore Events',
  },
  {
    id: 'slide-2',
    title: 'Build, Connect & Lead',
    subtitle: 'Join student clubs, RSVP in one click, and stay updated with smart reminders.',
    image: heroCampus,
    cta: 'View Recommendations',
  },
]

export function eventImageFor(event) {
  if (event?.poster_url) return event.poster_url
  const cat = (event?.category?.name || '').toLowerCase()
  if (cat.includes('music') || cat.includes('entertain') || cat.includes('literature')) return openMic
  if (cat.includes('art') || cat.includes('cultur') || cat.includes('communit')) return culturalFest
  if (cat.includes('sport') || cat.includes('health')) return heroCampus
  return aiHackathon
}
