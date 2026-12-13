import { t } from '../i18n/i18n'
import type { InfoPageId } from './pages'

interface Props {
  page: InfoPageId
  onBack: () => void
}

export function InfoPage({ page, onBack }: Props) {
  return (
    <article className="info" aria-labelledby="info-title">
      <button type="button" className="quiet small back" onClick={onBack}>
        {t('Back to my plan')}
      </button>
      {page === 'privacy' ? <Privacy /> : <Help />}
    </article>
  )
}

function Privacy() {
  return (
    <>
      <h2 id="info-title">{t('Privacy')}</h2>
      <p className="lede">
        {t('Crunchless has no accounts, no database, no ads and no tracking. Your exams, classes, plan, quiz results, notes you quiz from and settings are saved only in this browser, on this device.')}
      </p>
      <h3>{t('What leaves your device')}</h3>
      <p>{t('Only what you send to AI, and only when you ask for it:')}</p>
      <ul>
        <li>{t('a syllabus you paste, to split it into topics')}</li>
        <li>{t('a photo or PDF of your exam schedule, syllabus or timetable, to read the dates, topics and classes')}</li>
        <li>{t('notes you paste or upload to be quizzed on, and the topic name for a quiz')}</li>
      </ul>
      <p>
        {t("These go to Cloudflare Workers AI to be processed, and the answer comes straight back to you. Crunchless doesn't save them or keep a log of what's in them. Cloudflare handles the request under its own privacy policy.")}
      </p>
      <p>
        {t('To stop misuse, the AI service counts how many requests come from one connection each minute. The count is kept in memory for a minute and then dropped.')}
      </p>
      <h3>{t('Links you share')}</h3>
      <p>
        {t('A compare link holds your course names, exam dates and how ready you are, after the # in the address. That part never reaches a server, so only the people you send it to can read it.')}
      </p>
      <h3>{t('Reminders')}</h3>
      <p>{t('Reminders are shown by your own browser. Nothing is sent to a server to make them work.')}</p>
      <h3>{t('Deleting your data')}</h3>
      <p>
        {t("Use Clear everything at the bottom of the Today screen, or clear this site's data in your browser settings. Either one removes everything Crunchless saved.")}
      </p>
    </>
  )
}

const QUESTIONS: [string, string][] = [
  [
    'What does "Does it fit?" mean?',
    'It compares the study time each exam needs with your free hours before it. Tight means it fits with little room to spare. Does not fit means something has to give, and it suggests which less important topics to drop.',
  ],
  ['I missed a session. What now?', 'Tap Missed it, move it. The rest of the plan moves into your next free time, inside your daily limit and outside your sleep hours.'],
  [
    'What happens after a session?',
    'A short quiz checks the topic. Your score updates how sure you are of it, and the plan gives weaker topics more time. Questions you got wrong come back the day before the exam.',
  ],
  [
    'Does it work without internet?',
    'Yes, once it has loaded. Planning, marking sessions and the timer all work offline. Reading a file and making a quiz need a connection.',
  ],
  ['How do I keep my plan safe?', 'It lives in this browser. Save a backup file from My week, and restore it here or on another device.'],
  ['Can I use it on my phone?', 'Yes. In your browser menu, choose Add to Home Screen or Install, and it opens like an app.'],
]

function Help() {
  return (
    <>
      <h2 id="info-title">{t('About Crunchless')}</h2>
      <p className="lede">
        {t('Crunchless is an exam-aware study planner. It plans your study days around your exams, checks that everything fits in the hours you really have, and replans when a session slips.')}
      </p>
      <h3>{t('How the plan is made')}</h3>
      <ul>
        <li>{t('Topics you feel weakest on get more time and come first.')}</li>
        <li>{t('Each exam gets review sessions spread over the days before it.')}</li>
        <li>{t('Your classes, sleep hours and daily study limit are never crossed.')}</li>
        <li>{t('The day after an exam is kept lighter.')}</li>
      </ul>
      <h3>{t('Questions')}</h3>
      <dl className="faq">
        {QUESTIONS.map(([q, a]) => (
          <div key={q}>
            <dt>{t(q)}</dt>
            <dd>{t(a)}</dd>
          </div>
        ))}
      </dl>
      <p className="fine">
        {t('Made for Ryze Hacks 2026.')}{' '}
        <a href="https://github.com/abdo0687/Ryze-study-" rel="noopener">
          {t('Source code on GitHub')}
        </a>
      </p>
    </>
  )
}
