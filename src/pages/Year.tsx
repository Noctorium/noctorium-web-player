import { useEffect, useState } from 'react';
import { go } from '../router';
import { usePart } from '../live';
import { fetchStats, type AccountStats } from './Stats';
import { yearReview, type YearReview, hourName, DAY_NAMES } from '../year';

/** Whether Home offers the year in review: through December, as the year ends. */
export const yearSeason = () => new Date().getMonth() === 11;

/** The card at the end, drawn on a canvas so it can be saved as a picture. */
function cardPicture(r: YearReview): string {
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1080;
  const g = canvas.getContext('2d')!;
  const style = getComputedStyle(document.documentElement);
  const accent = style.getPropertyValue('--accent').trim() || '#b47cff';
  const background = style.getPropertyValue('--bg').trim() || '#120d18';
  const fill = g.createLinearGradient(0, 0, 1080, 1080);
  fill.addColorStop(0, accent);
  fill.addColorStop(1, background);
  g.fillStyle = fill;
  g.fillRect(0, 0, 1080, 1080);
  g.fillStyle = '#fff';
  const line = (text: string, y: number, size: number, bold = false) => {
    g.font = `${bold ? 700 : 400} ${size}px system-ui, sans-serif`;
    g.fillText(text, 90, y, 900);
  };
  line(`${r.span} in Noctorium`, 180, 44, true);
  line(`${r.hours} hours · ${r.streams} plays`, 300, 84, true);
  if (r.topTracks[0]) line(`Top song: ${r.topTracks[0].title} — ${r.topTracks[0].artist}`, 450, 40);
  if (r.topArtists[0]) line(`Top artist: ${r.topArtists[0].artist}`, 530, 40);
  if (r.topService) line(`Mostly on ${r.topService[0]}`, 610, 40);
  line(`Longest streak: ${r.longestStreak} days`, 690, 40);
  return canvas.toDataURL('image/png');
}

/** The year in review, page by page, ending on a card to save. Made from the account's stats, nothing counted here. */
export function YearPage() {
  const signedIn = !!usePart('account')?.signedIn;
  const [review, setReview] = useState<YearReview | null | undefined>(undefined);
  const [page, setPage] = useState(0);

  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    (async () => {
      const from = (s: AccountStats | null, span: string) => (s ? yearReview(s, span) : null);
      const found = from(await fetchStats('365d'), 'Your year') ?? from(await fetchStats('30d'), 'Your month');
      if (live) setReview(found);
    })();
    return () => { live = false; };
  }, [signedIn]);

  if (!signedIn) {
    return (
      <div className="settings">
        <div className="settings-head"><h1 className="page-title">Your year</h1></div>
        <p className="muted">Your year is made from your Noctorium account's stats: every song played on any device signed in to it.</p>
        <button className="button primary" onClick={() => go('/account')}>Sign in</button>
      </div>
    );
  }
  if (review === undefined) return <div className="settings"><p className="muted">Looking back…</p></div>;
  if (review === null) return <div className="settings"><h1 className="page-title">Your year</h1><p className="muted">Not enough plays yet, or your stats could not be reached. Play some more and look again.</p></div>;

  const pages: [string, string, string[]][] = [
    [`${review.hours} hours`, `${review.span}: ${review.streams} plays of ${review.songs} songs.`, []],
    ...(review.topTracks.length ? [['Your top songs', 'Played most', review.topTracks.map((t, i) => `${i + 1}. ${t.title} — ${t.artist}`)] as [string, string, string[]]] : []),
    ...(review.topArtists.length ? [['Your top artists', 'Heard most', review.topArtists.map((a, i) => `${i + 1}. ${a.artist} · ${a.streams} plays`)] as [string, string, string[]]] : []),
    ...(review.topService ? [[review.topService[0], `${review.topService[1]}% of your plays were on ${review.topService[0]}.`, []] as [string, string, string[]]] : []),
    [`${review.longestStreak} days`, 'Your longest streak: days in a row with something playing.', []],
    ...(review.busiestHour != null ? [[hourName(review.busiestHour), `Your busiest hour${review.busiestDay ? `, and ${DAY_NAMES[review.busiestDay - 1]} your busiest day` : ''}.`, []] as [string, string, string[]]] : []),
  ];
  const last = page >= pages.length;
  const [big, about, list] = last ? ['', '', []] : pages[page];

  return (
    <div className="settings year-page">
      <div className="settings-head"><h1 className="page-title">{review.span}</h1></div>
      <div className="year-card">
        {last ? (
          <>
            <img src={cardPicture(review)} alt={`${review.span} in Noctorium: ${review.hours} hours, ${review.streams} plays`} />
          </>
        ) : (
          <>
            <div className="year-big">{big}</div>
            <p>{about}</p>
            {list.map((item) => <p key={item} className="muted">{item}</p>)}
          </>
        )}
      </div>
      <div className="chips">
        {page > 0 && <button className="button" onClick={() => setPage(page - 1)}>Back</button>}
        {!last && <button className="button primary" onClick={() => setPage(page + 1)}>{page === pages.length - 1 ? 'Your card' : 'Next'}</button>}
        {last && <a className="button primary" href={cardPicture(review)} download="noctorium-year.png">Save picture</a>}
      </div>
    </div>
  );
}
