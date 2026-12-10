import type { People, Person, PersonPlay, PersonTrack } from '../types';

/*
 * Finding and following people, in the hosted player, which asks the account service itself. Noctorium does the same in
 * its core (People.kt); the words are the same.
 */

/** Somebody as the service says them. */
export interface Said {
  username: string; name: string; avatarUrl?: string | null; private: boolean; following: boolean; followsYou: boolean; friends: boolean;
  visible?: boolean; followers?: number | null; followed?: number | null;
  nowPlaying?: PersonTrack | null; recentPlays?: PersonPlay[] | null;
}

export function shown(p: Said): Person {
  return {
    username: p.username, name: p.name, avatar: p.avatarUrl ?? undefined, following: p.following, followsYou: p.followsYou, friends: p.friends,
    visible: p.visible, nowPlaying: p.nowPlaying ?? null, recentPlays: p.recentPlays ?? null,
    line: `@${p.username}${p.friends ? ' · Friends' : p.followsYou ? ' · Follows you' : p.private ? ' · Private' : ''}`,
    followLabel: p.following ? 'Following' : p.followsYou ? 'Follow back' : 'Follow',
    about: p.visible === false ? 'This account is private. Follow each other to be friends and see the rest.'
      : p.followers == null ? '' : `${p.followers === 1 ? '1 follower' : `${p.followers} followers`} · follows ${p.followed ?? 0}`,
  };
}

const EMPTY: Record<string, string> = { friends: 'No friends yet. Follow somebody; when they follow you back, they are here.' };
const TYPING_MS = 300;

export class HostedPeople {
  private state: People = { query: '', list: 'friends', searching: false, found: [], loading: false, nobody: EMPTY.friends };
  private asked = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;

  /** [call] asks the service as whoever is signed in: what it said, or why not as an Error. [changed]: the counts have. */
  constructor(private call: (path: string, body?: object) => Promise<any>, private emit: (people: People) => void, private changed: () => void) {}

  send() {
    this.emit(this.state);
  }

  private set(change: Partial<People>) {
    this.state = { ...this.state, ...change };
    this.state.searching = this.state.query.trim().replace(/^@/, '').length >= 2;
    this.state.nobody = this.state.searching ? 'Nobody by that name.' : EMPTY[this.state.list] ?? 'Nobody yet.';
    this.send();
  }

  search(query: string) {
    this.set({ query, opened: undefined });
    this.load(TYPING_MS);
  }

  show(list: string) {
    this.set({ query: '', list: list as People['list'], opened: undefined });
    this.load(0);
  }

  private load(after: number) {
    clearTimeout(this.timer);
    const mine = ++this.asked;
    this.set({ found: [], loading: true, error: undefined });
    this.timer = setTimeout(async () => {
      const { searching, query, list } = this.state;
      const change = await this.ask(async () => ({ found: ((await this.call(searching ? `/api/people?q=${encodeURIComponent(query.trim())}` : `/api/people?list=${list}`)).people as Said[]).map(shown) }));
      if (mine === this.asked) this.set({ ...change, loading: false });
    }, after);
  }

  private async ask(work: () => Promise<Partial<People>>): Promise<Partial<People>> {
    try {
      return { error: undefined, ...(await work()) };
    } catch (error) {
      return { error: error instanceof Error ? error.message : String(error) };
    }
  }

  async open(username: string) {
    this.set(await this.ask(async () => ({ opened: shown((await this.call(`/api/people/${encodeURIComponent(username)}`)).person) })));
  }

  close() {
    this.set({ opened: undefined });
  }

  follow(username: string) {
    const person = this.state.found.find((p) => p.username === username) ?? this.state.opened;
    return this.act(username, person?.username === username && person.following ? 'unfollow' : 'follow');
  }

  remove(username: string) {
    return this.act(username, 'remove');
  }

  private async act(username: string, action: string) {
    this.set(await this.ask(async () => {
      const now = shown((await this.call(`/api/people/${encodeURIComponent(username)}`, { action })).person);
      this.changed();
      return {
        found: this.state.found.map((p) => (p.username === now.username ? now : p)),
        opened: this.state.opened?.username === now.username ? now : this.state.opened,
      };
    }));
  }

  /** Signed out: nobody's people. */
  clear() {
    clearTimeout(this.timer);
    this.asked++;
    this.set({ query: '', list: 'friends', found: [], opened: undefined, loading: false, error: undefined });
  }
}
