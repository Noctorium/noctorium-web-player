import { beforeEach, describe, expect, it } from 'vitest';
import { HostedPeople, shown, type Said } from './people';
import type { People } from '../types';

const bo = (more: Partial<Said> = {}): Said => ({ username: 'bo', name: 'Bo', avatarUrl: null, private: true, following: false, followsYou: true, friends: false, ...more });

let asked: string[];
let state: People;
let changes: number;
let people: HostedPeople;
const settle = (ms = 20) => new Promise((r) => setTimeout(r, ms));

beforeEach(() => {
  asked = [];
  changes = 0;
  people = new HostedPeople(async (path, body) => {
    asked.push(path + (body ? JSON.stringify(body) : ''));
    if (path === '/api/people/nobody') throw new Error('There is nobody with that username.');
    if (body) return { person: bo((body as any).action === 'follow' ? { following: true, friends: true, visible: true, followers: 2, followed: 1 } : {}) };
    if (path === '/api/people/bo') return { person: bo({ visible: false }) };
    return { people: [bo()] };
  }, (p) => { state = p; }, () => { changes++; });
});

describe('people in the hosted player', () => {
  it('searches once for a name typed, and shows a list when nothing is', async () => {
    people.search('b');
    people.search('bo & co');
    await settle(360);
    expect(asked).toEqual(['/api/people?q=bo%20%26%20co']);
    expect(state.found[0]).toMatchObject({ line: '@bo · Follows you', followLabel: 'Follow back' });
    people.show('followers');
    await settle();
    expect(asked.at(-1)).toBe('/api/people?list=followers');
    expect(state.nobody).toBe('Nobody yet.');
  });

  it('follows back, wherever they are shown', async () => {
    people.show('followers');
    await settle();
    await people.open('bo');
    expect(state.opened?.about).toMatch(/private/);
    await people.follow('bo');
    expect(state.found[0]).toMatchObject({ friends: true, followLabel: 'Following', line: '@bo · Friends' });
    expect(state.opened?.about).toBe('2 followers · follows 1');
    expect(changes).toBe(1);
    await people.follow('bo');
    expect(asked.at(-1)).toBe('/api/people/bo{"action":"unfollow"}');
    await people.remove('bo');
    expect(asked.at(-1)).toContain('remove');
    people.close();
    expect(state.opened).toBeUndefined();
  });

  it('says a refusal, and forgets everybody on signing out', async () => {
    await people.open('nobody');
    expect(state.error).toBe('There is nobody with that username.');
    people.show('friends');
    people.clear();
    await settle();
    expect(state).toMatchObject({ found: [], loading: false, error: undefined });
  });

  it('puts people in words', () => {
    expect(shown(bo({ followsYou: false })).line).toBe('@bo · Private');
    expect(shown(bo({ followsYou: false, private: false })).line).toBe('@bo');
    expect(shown(bo({ followers: 1, followed: 0 })).about).toBe('1 follower · follows 0');
  });
});
