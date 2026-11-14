import { Fragment, useEffect, useRef, useState, type CSSProperties } from 'react';
import handwriting from './handwriting.json';
import MorningAudio from './MorningAudio';
import NotebookLighting from './NotebookLighting';
import { environmentConfig, getEnvironment } from './environment';
import './landing.css';

type InkWord = { text: string; src: string; width: number; height: number };

function Ink({ words }: { words: InkWord[] }) {
  return words.map((word, index) => (
    <Fragment key={word.src}>
      <span className="notebook-word" style={{
        '--word-width': word.width, '--word-height': word.height,
        '--word-ink': `url("${word.src}")`,
      } as CSSProperties}>{word.text}</span>
      {index < words.length - 1 ? ' ' : null}
    </Fragment>
  ));
}

function InkCheck() {
  return <svg className="notebook-sound-check" viewBox="0 0 22 22" aria-hidden="true" focusable="false">
    <path d="M3.4 11.7C5 13.2 6.3 15.3 7.9 16.4C11 12.6 14.9 6.9 18.9 3.8"
      fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M7.8 16.1C11.5 11.8 15.3 6.5 18.5 4.3"
      fill="none" stroke="currentColor" strokeWidth=".65" strokeLinecap="round" opacity=".35" />
  </svg>;
}

function loadReadingPreferences() {
  try {
    const saved = JSON.parse(localStorage.getItem('portfolio-accessibility-preferences') || '{}');
    return { reduceMotion: !!saved.reduceMotion, highContrast: !!saved.highContrast, largeText: !!saved.largeText };
  } catch { return { reduceMotion: false, highContrast: false, largeText: false }; }
}

export default function LandingPage() {
  const [preferences] = useState(loadReadingPreferences);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [audioError, setAudioError] = useState(false);
  const [visible, setVisible] = useState(() => !document.hidden);
  const [environment, setEnvironment] = useState(getEnvironment);
  const audio = useRef<MorningAudio | null>(null);

  useEffect(() => {
    const refresh = () => {
      setVisible(!document.hidden);
      setEnvironment(getEnvironment());
    };
    refresh();
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('pageshow', refresh);
    window.addEventListener('focus', refresh);
    const clock = window.setInterval(refresh, environmentConfig.clockCheckMs);
    return () => {
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('pageshow', refresh);
      window.removeEventListener('focus', refresh);
      window.clearInterval(clock);
    };
  }, []);

  useEffect(() => {
    let current = true;
    void audio.current?.setActive(soundEnabled && visible, !visible, environmentConfig.audio[environment])
      .catch(() => {
        if (current) {
          audio.current?.dispose();
          audio.current = null;
          setAudioError(true);
          setSoundEnabled(false);
        }
      });
    return () => { current = false; };
  }, [soundEnabled, visible, environment]);

  useEffect(() => () => { audio.current?.dispose(); audio.current = null; }, []);

  const enableSound = () => {
    if (soundEnabled) return;
    try {
      audio.current ??= new MorningAudio();
      void audio.current.unlock().catch(() => { setAudioError(true); setSoundEnabled(false); });
      setAudioError(false);
      setSoundEnabled(true);
    } catch { setAudioError(true); }
  };

  return (
    <main className="landing-page"
      data-environment={environment}
      data-reduced-motion={preferences.reduceMotion || undefined}
      data-high-contrast={preferences.highContrast || undefined}
      data-large-text={preferences.largeText || undefined}
      aria-label="Landing page — Aditya’s notebook">
      <article className="notebook" aria-labelledby="notebook-name">
        <div className="notebook-page notebook-page-left">
          <div className="notebook-writing">
            <div className="notebook-controls" aria-label="Notebook controls">
              <div className="notebook-sound-control">
                <button type="button" aria-pressed={soundEnabled}
                  aria-label="Sound on" aria-describedby="notebook-sound-status"
                  onClick={enableSound}>
                  <span className="notebook-sound-label"><Ink words={handwriting['sound-on']} /></span>
                  <InkCheck />
                </button>
                <button type="button" aria-pressed={!soundEnabled}
                  aria-label="Sound off" aria-describedby="notebook-sound-status"
                  onClick={() => setSoundEnabled(false)}>
                  <span className="notebook-sound-label"><Ink words={handwriting['sound-off']} /></span>
                  <InkCheck />
                </button>
                <span id="notebook-sound-status" className="notebook-audio-announcement" role="status">
                  {audioError ? 'Sound unavailable — try Sound on again' : ''}
                </span>
              </div>
            </div>

            <header className="notebook-identity">
              <h1 id="notebook-name"><Ink words={handwriting.name} /></h1>
              <p><Ink words={handwriting.role} /></p>
            </header>
            <p className="notebook-paragraph">
              <span className="notebook-source-line">
                <Ink words={handwriting.internship.slice(0, 5)} />{' '}
                <a className="notebook-link" href="https://www.optimas.ai/" target="_blank" rel="noopener noreferrer">
                  <Ink words={handwriting.internship.slice(5)} />
                </a>{' '}
              </span>
              <span className="notebook-source-line"><Ink words={handwriting.platform} /></span>
            </p>
            <section className="notebook-paragraph" aria-labelledby="notebook-strengths">
              <h2 id="notebook-strengths"><Ink words={handwriting['strengths-heading']} /></h2>
              <p><span className="notebook-source-line"><Ink words={handwriting.strengths} />{' '}</span><Ink words={handwriting.research} /></p>
            </section>
            <section className="notebook-paragraph" aria-labelledby="notebook-learning">
              <h2 id="notebook-learning"><Ink words={handwriting['learning-heading']} /></h2>
              <p><span className="notebook-source-line"><Ink words={handwriting.learning} />{' '}</span><Ink words={handwriting.system} /></p>
            </section>
            <p className="notebook-cta">
              <a className="notebook-portfolio-link" href="/home"><Ink words={handwriting.portfolio} /></a>
            </p>
            <footer className="notebook-credit">
              <Ink words={handwriting.credit.slice(0, 2)} />{' '}
              <a className="notebook-link" href="https://burcs.dev/" target="_blank" rel="noopener noreferrer">
                <Ink words={handwriting.credit.slice(2)} />
              </a>
            </footer>
          </div>
        </div>
        <div className="notebook-page notebook-page-right" aria-hidden="true" />
        <div className="notebook-binding" aria-hidden="true" />
        <NotebookLighting environment={environment} />
      </article>
    </main>
  );
}
