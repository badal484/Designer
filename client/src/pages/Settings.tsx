import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { type FormEvent, type ReactNode, useState } from 'react';
import { useNavigate } from 'react-router';
import { ME_KEY } from '../auth/auth-context';
import { useAuth } from '../auth/useAuth';
import { PageHeader } from '../components/PageHeader';
import { Button } from '../components/ui/Button';
import { buttonClasses } from '../components/ui/button-classes';
import { TextField } from '../components/ui/Field';
import { InlineError } from '../components/ui/States';
import { api, ApiError, errorMessage } from '../lib/api';
import type { User } from '../lib/types';

function Section({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <section className="grid gap-4 border-t border-line py-8 md:grid-cols-[16rem_1fr]">
      <div>
        <h2 className="font-display text-xl">{title}</h2>
        <p className="mt-1 text-sm text-ink-muted">{description}</p>
      </div>
      <div className="max-w-lg">{children}</div>
    </section>
  );
}

function Profile({ user }: { user: User }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(user.name);
  const [city, setCity] = useState(user.city);
  const save = useMutation({
    mutationFn: async () => (await api<{ user: User }>('/account', { method: 'PATCH', json: { name, city } })).user,
    onSuccess: (updated) => queryClient.setQueryData(ME_KEY, updated),
  });
  const errors = save.error instanceof ApiError ? save.error.fieldErrors() : {};

  const submit = (event: FormEvent) => {
    event.preventDefault();
    save.mutate();
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <TextField label="Name" value={name} onChange={(event) => setName(event.target.value)} required maxLength={60} error={errors.name} />
      <TextField
        label="City"
        value={city}
        onChange={(event) => setCity(event.target.value)}
        maxLength={60}
        placeholder="e.g. Bengaluru"
        hint="Used for weather-aware outfits and the stylist."
        error={errors.city}
      />
      <TextField label="Email" value={user.email} disabled readOnly />
      {save.isError && !Object.keys(errors).length && <InlineError>{errorMessage(save.error)}</InlineError>}
      <div className="flex items-center gap-3">
        <Button type="submit" loading={save.isPending}>
          Save changes
        </Button>
        {save.isSuccess && (
          <span role="status" className="text-sm text-success-600">
            Saved
          </span>
        )}
      </div>
    </form>
  );
}

function DeleteAccount({ user }: { user: User }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const remove = useMutation({
    mutationFn: () => api<void>('/account', { method: 'DELETE', json: { email } }),
    onSuccess: () => {
      queryClient.clear();
      queryClient.setQueryData(ME_KEY, null);
      navigate('/', { replace: true });
    },
  });
  const matches = email.trim().toLowerCase() === user.email.toLowerCase();

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (matches) remove.mutate();
      }}
      className="flex flex-col gap-4 rounded-lg border border-danger-600/30 bg-danger-50 p-4"
    >
      <p className="text-sm">
        This permanently deletes your account, every piece and photo, your outfits, plans and chats. It can't be undone. Download your data first if you want a copy.
      </p>
      <TextField
        label={`Type ${user.email} to confirm`}
        type="email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        autoComplete="off"
      />
      {remove.isError && <InlineError>{errorMessage(remove.error)}</InlineError>}
      <div>
        <Button type="submit" variant="danger" disabled={!matches} loading={remove.isPending}>
          Delete my account
        </Button>
      </div>
    </form>
  );
}

export function Settings() {
  const { user } = useAuth();
  if (!user) return null;
  return (
    <>
      <PageHeader title="Settings" />
      <div className="mt-8">
        <Section title="Profile" description="How Styloom greets you and where you are.">
          <Profile user={user} />
        </Section>
        <Section title="Your data" description="Everything Styloom stores about you, as a JSON file.">
          <a href="/api/account/export" download className={buttonClasses('secondary')}>
            <Download className="size-4" aria-hidden="true" />
            Download my data
          </a>
        </Section>
        <Section title="Delete account" description="Remove your account and all of its data.">
          <DeleteAccount user={user} />
        </Section>
      </div>
    </>
  );
}
