import { useEffect, useState } from 'react';
import { send, usePart } from '../live';
import { Cover, Spinner, Switch } from '../components/Common';
import { cls } from '../util';
import { go } from '../router';
import { Row } from './Settings';
import type { Person, PersonTrack } from '../types';

/*
 * People, on the account page: the username and whether the profile is public, and finding and following others. Two
 * people who follow each other are friends.
 */

const LISTS = [['friends', 'Friends'], ['followers', 'Followers'], ['following', 'Following']] as const;

export function PeopleSection() {
  const account = usePart('account');
  const people = usePart('people');
  const [username, setUsername] = useState('');
  const [query, setQuery] = useState('');
  useEffect(() => setUsername(account?.username ?? ''), [account?.username]);
  useEffect(() => { if (account?.username) void send('peopleList', { list: 'friends' }); }, [account?.username]);
  // A Noctorium, or a service, from before usernames.
  if (!account?.username || !people) return null;
  const busy = !!account.profileBusy;

  const search = (text: string) => {
    setQuery(text);
    void send('peopleSearch', { query: text });
  };

  return (
    <section>
      <h2 className="legend">People</h2>
      <Row setting="account-username" title="Username" detail="How people find you.">
        <input className="field" value={username} onChange={(e) => setUsername(e.target.value)} aria-label="Username" autoCapitalize="none" spellCheck={false} maxLength={21} />
        <button className="button small" disabled={busy || !username.trim() || username === account.username} onClick={() => send('noctoriumProfile', { action: 'username', username: username.trim() })}>Save</button>
      </Row>
      <Row setting="account-private" title="Private profile" detail={account.private ? 'Only friends see the rest of your profile. People can still find you.' : 'Public: everyone on Noctorium sees your profile.'}>
        <Switch on={!!account.private} change={(on) => send('noctoriumProfile', { action: 'privacy', private: String(on) })} label="Private profile" />
      </Row>
      <Row setting="account-people" title="Find people" detail="By username or name. Follow each other and you are friends.">
        <input className="field" type="search" value={query} onChange={(e) => search(e.target.value)} aria-label="Find people" placeholder="@username" autoCapitalize="none" spellCheck={false} />
      </Row>
      {!people.searching && (
        <div className="people-tabs" role="group" aria-label="Your people">
          {LISTS.map(([id, label]) => (
            <button key={id} className={cls('button small', people.list === id && 'primary')} aria-pressed={people.list === id} onClick={() => { setQuery(''); void send('peopleList', { list: id }); }}>
              {label} {account[id] ?? 0}
            </button>
          ))}
        </div>
      )}
      {people.error && <p className="account-error" role="alert">{people.error}</p>}
      {people.opened && <><PersonRow person={people.opened} opened /><PersonListening person={people.opened} /></>}
      {people.loading ? <Spinner /> : people.found.map((p) => <PersonRow key={p.username} person={p} />)}
      {!people.loading && !people.found.length && !people.error && <p className="muted">{people.nobody}</p>}
    </section>
  );
}

/** Search's Users: the people found, and the one opened, with what they are listening to. */
export function UsersResults() {
  const people = usePart('people');
  if (!people) return null;
  return (
    <section style={{ marginTop: 14 }}>
      {people.error && <p className="account-error" role="alert">{people.error}</p>}
      {people.opened && <><PersonRow person={people.opened} opened /><PersonListening person={people.opened} /></>}
      {people.loading ? <Spinner /> : people.found.map((p) => <PersonRow key={p.username} person={p} />)}
      {!people.loading && !people.found.length && !people.error && <p className="muted">{people.nobody}</p>}
    </section>
  );
}

/** Plays here what they play: a search for it, as Everything. */
function playHere(track: PersonTrack) {
  void send('searchKind', { kind: 'MUSIC' });
  go(`/search?q=${encodeURIComponent(`${track.artist} ${track.title}`.trim())}`);
}

/** What an opened profile's owner plays now and played last, where they let it be seen; asked again every 15 s. */
function PersonListening({ person }: { person: Person }) {
  const { username } = person;
  useEffect(() => {
    const again = setInterval(() => void send('personOpen', { username }), 15_000);
    return () => clearInterval(again);
  }, [username]);
  if (person.visible === false) return null;
  const plays = person.recentPlays;
  if (plays == null) return <p className="muted">{person.name} keeps what they listen to to themselves.</p>;
  const now = person.nowPlaying;
  return (
    <div className="person-listening">
      <h3 className="legend">Now playing</h3>
      {now ? (
        <div className="setting">
          <span style={{ width: 48, height: 48, flex: 'none' }}>{now.artworkUrl && <Cover url={now.artworkUrl} />}</span>
          <span className="label"><strong>{now.title}</strong><small>{now.artist}</small></span>
          <button className="button small" onClick={() => playHere(now)}>Play it here</button>
        </div>
      ) : <p className="muted">Nothing right now.</p>}
      {plays.length > 0 && (
        <>
          <h3 className="legend">Recently played</h3>
          <ul className="muted" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {plays.map((p, i) => <li key={i} className="ellipsis">{p.title} · {p.artist}</li>)}
          </ul>
        </>
      )}
    </div>
  );
}

function PersonRow({ person, opened }: { person: Person; opened?: boolean }) {
  const { username } = person;
  return (
    <div className="setting person">
      <button className="person-who" aria-label={opened ? `Close ${person.name}` : `Open ${person.name}`} onClick={() => send(opened ? 'personClose' : 'personOpen', { username })}>
        <span className="avatar" style={{ width: 40, height: 40, fontSize: 18 }}>{person.avatar ? <Cover url={person.avatar} round /> : person.name[0]?.toUpperCase()}</span>
        <span className="label"><strong>{person.name}</strong><small>{person.line}</small>{opened && person.about && <small>{person.about}</small>}</span>
      </button>
      {person.followsYou && <button className="button small" onClick={() => send('personRemove', { username })}>Remove follower</button>}
      <button className={cls('button small', !person.following && 'primary')} onClick={() => send('personFollow', { username })}>{person.followLabel}</button>
    </div>
  );
}
