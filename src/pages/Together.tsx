import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Headphones } from '../icons';
import { live, send, usePart } from '../live';
import { Empty, Spinner, Switch } from '../components/Common';
import { go } from '../router';

/**
 * Listen Together: making or joining a room with other people, and, in one, its code to send them, who is there, and
 * whose the controls are. What plays is the player's to show.
 */
export function TogetherPage() {
  const together = usePart('together');
  const account = usePart('account');
  const [code, setCode] = useState('');
  if (!together) return <Empty icon={<Headphones size={44} />} title="Listen together">The Noctorium this page is served from is older than rooms. Update it to use them.</Empty>;

  const copy = async () => {
    await navigator.clipboard.writeText(together.link!).then(() => live.notice('Link copied', 'good'), () => live.notice(together.link!));
  };

  return (
    <div className="settings">
      <h1 className="page-title">Listen together</h1>
      <p className="page-subtitle">{together.says}</p>
      {together.message && <div className="banner" role="status">{together.message}</div>}
      {together.code ? (
        <>
          <div className="setting">
            <Headphones />
            <div className="label"><strong style={{ fontSize: 26, letterSpacing: '.08em' }}>{together.code}</strong><small>The room’s code</small></div>
            <button className="button primary" onClick={copy}>Copy link</button>
            <button className="button" onClick={() => send('leaveRoom')}>Leave</button>
          </div>
          {together.isHost && (
            <div className="setting">
              <div className="label"><strong>Everyone has the controls</strong><small>Off: only you can play, pause and skip. Anyone can still add songs.</small></div>
              <Switch on={together.everyone} change={(on) => send('roomForEveryone', { on })} label="Everyone has the controls" />
            </div>
          )}
          {together.isHost && (
            <div className="setting">
              <div className="label"><strong>Party</strong><small>Friends with a Noctorium account add songs from their phone’s browser, no app needed.</small></div>
              <Switch on={!!together.party} change={(on) => send('roomParty', { on })} label="Party" />
            </div>
          )}
          {together.partyLink && <PartyCode link={together.partyLink} />}
          <section>
            <h2>Listening</h2>
            {together.members.map((m) => (
              <div key={m.id} className="setting">
                {m.avatar ? <img src={m.avatar} alt="" width={32} height={32} style={{ borderRadius: '50%', objectFit: 'cover' }} /> : <Headphones />}
                <div className="label"><strong>{m.name}</strong>{m.host && <small>Host</small>}</div>
              </div>
            ))}
          </section>
        </>
      ) : !account?.signedIn ? (
        <div className="setting">
          <Headphones />
          <div className="label"><strong>Sign in to listen together</strong><small>Rooms are for people with a Noctorium account.</small></div>
          <button className="button primary" onClick={() => go('/settings')}>Open Settings</button>
        </div>
      ) : (
        <>
          <div className="setting">
            <Headphones />
            <div className="label"><strong>Start a room</strong><small>What is playing now comes with you.</small></div>
            <button className="button primary" disabled={together.busy} onClick={() => send('startRoom')}>{together.busy ? <Spinner /> : 'Start'}</button>
          </div>
          <form className="setting" onSubmit={(e) => { e.preventDefault(); send('joinRoom', { code }); }}>
            <div className="label"><strong>Join a room</strong><small>Its code, or its link.</small></div>
            <input className="field" style={{ maxWidth: 220 }} aria-label="Room code or link" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Room code" maxLength={80} autoComplete="off" />
            <button className="button" disabled={together.busy || !code.trim()}>Join</button>
          </form>
        </>
      )}
    </div>
  );
}

/** The party's page as a QR code, dark on light as a phone's camera reads best, and as an address. */
function PartyCode({ link }: { link: string }) {
  const [svg, setSvg] = useState('');
  useEffect(() => {
    let current = true;
    QRCode.toString(link, { type: 'svg', margin: 2, errorCorrectionLevel: 'M', color: { dark: '#000000', light: '#ffffff' } })
      .then((made) => current && setSvg(made), () => {});
    return () => { current = false; };
  }, [link]);
  return (
    <div className="setting">
      <div role="img" aria-label={`QR code for ${link}`} style={{ width: 160, height: 160, flex: 'none', borderRadius: 8, overflow: 'hidden' }} dangerouslySetInnerHTML={{ __html: svg }} />
      <div className="label"><strong>Scan to add songs</strong><small>{link.replace(/^https?:\/\//, '')}</small></div>
    </div>
  );
}
