import { useCallback, useEffect, useState } from 'react'
import type { Exam, StudySession } from '../scheduler'
import { dueReminders, type Reminder } from './reminders'

export type ReminderStatus = 'unsupported' | 'off' | 'on' | 'blocked'

const ON_KEY = 'crunchless:reminders'
const SENT_KEY = 'crunchless:reminders-sent'

const supported = () => typeof window !== 'undefined' && 'Notification' in window

function initialStatus(): ReminderStatus {
  if (!supported()) return 'unsupported'
  if (Notification.permission === 'denied') return 'blocked'
  return Notification.permission === 'granted' && localStorage.getItem(ON_KEY) === 'on' ? 'on' : 'off'
}

function readSent(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(SENT_KEY) ?? '[]') as string[])
  } catch {
    return new Set()
  }
}

async function show(r: Reminder): Promise<void> {
  const options = { body: r.body, tag: r.id, icon: '/icon-192.png', badge: '/icon-192.png' }
  const reg = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : undefined
  if (reg) await reg.showNotification(r.title, options)
  else new Notification(r.title, options)
}

/**
 * Local reminders: 10 minutes before each session, and one nudge a day when
 * earlier sessions were never marked. They only fire while the app is open or
 * installed, since there is no server to push them.
 */
export function useReminders(sessions: StudySession[], exams: Exam[], now: { date: string; minute: number }) {
  const [status, setStatus] = useState<ReminderStatus>(initialStatus)

  useEffect(() => {
    if (status !== 'on' || Notification.permission !== 'granted') return
    const sent = readSent()
    const due = dueReminders({ sessions, exams, now, sent })
    if (due.length === 0) return
    for (const r of due) sent.add(r.id)
    localStorage.setItem(SENT_KEY, JSON.stringify([...sent].slice(-200)))
    for (const r of due) void show(r).catch(() => {})
  }, [status, sessions, exams, now])

  const turnOn = useCallback(async () => {
    if (!supported()) return
    const answer = await Notification.requestPermission()
    if (answer === 'granted') {
      localStorage.setItem(ON_KEY, 'on')
      setStatus('on')
    } else {
      setStatus(answer === 'denied' ? 'blocked' : 'off')
    }
  }, [])

  const turnOff = useCallback(() => {
    localStorage.removeItem(ON_KEY)
    setStatus('off')
  }, [])

  return { status, turnOn, turnOff }
}
