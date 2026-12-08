import type { User } from '@doc-ai/shared';
import { type FormEvent, useEffect, useState } from 'react';
import { ApiError, api } from './api';

export default function App() {
  const [user, setUser] = useState<User | null | undefined>(undefined);

  useEffect(() => {
    api.me().then(setUser, () => setUser(null));
  }, []);

  return (
    <main>
      <h1>Doc AI Q&amp;A</h1>
      {user === undefined ? (
        <p>Loading…</p>
      ) : user ? (
        <SignedIn user={user} onLogout={() => setUser(null)} />
      ) : (
        <SignedOut onSignedIn={setUser} />
      )}
    </main>
  );
}

function SignedOut({ onSignedIn }: { onSignedIn: (user: User) => void }) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const body = { email: String(form.get('email')), password: String(form.get('password')) };
    setError(null);
    try {
      const { user } = mode === 'login' ? await api.login(body) : await api.signup(body);
      onSignedIn(user);
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 401 ? 'Wrong email or password.' : String(err),
      );
    }
  }

  return (
    <section>
      <h2>{mode === 'login' ? 'Log in' : 'Sign up'}</h2>
      <form onSubmit={submit}>
        <label>
          Email <input name="email" type="email" autoComplete="email" required />
        </label>
        <label>
          Password{' '}
          <input
            name="password"
            type="password"
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            minLength={mode === 'signup' ? 12 : undefined}
            required
          />
        </label>
        <button type="submit">{mode === 'login' ? 'Log in' : 'Create account'}</button>
      </form>
      {error && <p role="alert">{error}</p>}
      <button type="button" onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}>
        {mode === 'login' ? 'Need an account? Sign up' : 'Have an account? Log in'}
      </button>
    </section>
  );
}

function SignedIn({ user, onLogout }: { user: User; onLogout: () => void }) {
  async function logout() {
    await api.logout().catch(() => {});
    onLogout();
  }

  return (
    <>
      <p>
        Signed in as <strong>{user.email}</strong>{' '}
        <button type="button" onClick={logout}>
          Log out
        </button>
      </p>
      <TitledList heading="Documents" {...documents} />
      <TitledList heading="Chats" {...chats} />
    </>
  );
}

interface Titled {
  id: string;
  title: string;
}

// Module-level, so the list's effect runs once.
const documents = {
  load: async () => (await api.documents()).documents,
  create: async (title: string) => (await api.createDocument(title)).document,
};
const chats = {
  load: async () => (await api.chats()).chats,
  create: async (title: string) => (await api.createChat(title)).chat,
};

/** Temporary: proves per-user scoping until upload and chat land in #6. */
function TitledList({
  heading,
  load,
  create,
}: {
  heading: string;
  load: () => Promise<Titled[]>;
  create: (title: string) => Promise<Titled>;
}) {
  const [items, setItems] = useState<Titled[]>([]);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    load().then(setItems, (e) => setError(String(e)));
  }, [load]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formEl = event.currentTarget;
    const title = String(new FormData(formEl).get('title'));
    try {
      const item = await create(title);
      setItems((prev) => [item, ...prev]);
      formEl.reset();
    } catch (err) {
      setError(String(err));
    }
  }

  return (
    <section>
      <h2>{heading}</h2>
      <form onSubmit={submit}>
        <input name="title" placeholder="Title" maxLength={200} required />
        <button type="submit">Add</button>
      </form>
      {error && <p role="alert">{error}</p>}
      <ul>
        {items.map((item) => (
          <li key={item.id}>{item.title}</li>
        ))}
      </ul>
    </section>
  );
}
