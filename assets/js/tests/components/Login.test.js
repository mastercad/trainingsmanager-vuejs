import { flushPromises, mount } from '@vue/test-utils';
import Login from '../../views/Login.vue';
import SecurityAPI from '../../controllers/security.js';

jest.mock('../../controllers/security.js', () => ({
  googleAvailability: jest.fn()
}));

beforeEach(() => {
  SecurityAPI.googleAvailability.mockResolvedValue({ data: { available: false } });
});

function openLogin(status) {
  return mount(Login, {
    global: {
      mocks: {
        $route: { query: {} },
        $store: { getters: {
          'security/isAuthenticated': false,
          'security/isLoading': false,
          'security/hasError': true,
          'security/error': { message: 'Technical transport message', response: { status } }
        } }
      },
      stubs: { AppLink: true }
    }
  });
}

it('explains a server failure without displaying the raw request error', () => {
  const view = openLogin(500);
  expect(view.get('[role="alert"]').text()).toContain('Anmeldung ist vorübergehend nicht verfügbar');
  expect(view.text()).not.toContain('Technical transport message');
  view.unmount();
});

it('distinguishes rejected credentials from a server failure', () => {
  const view = openLogin(401);
  expect(view.get('[role="alert"]').text()).toContain('Prüfe E-Mail-Adresse und Passwort');
  view.unmount();
});

it('can reveal the password without changing the address or password', async () => {
  const view = openLogin(401);
  await view.get('[autocomplete="username"]').setValue('person@example.com');
  await view.get('[autocomplete="current-password"]').setValue('example password');
  await view.get('button[aria-label="Passwort anzeigen"]').trigger('click');
  expect(view.get('[autocomplete="current-password"]').attributes('type')).toBe('text');
  expect(view.get('[autocomplete="current-password"]').element.value).toBe('example password');
  expect(view.get('[autocomplete="username"]').element.value).toBe('person@example.com');
  await view.get('button[aria-label="Passwort verbergen"]').trigger('click');
  expect(view.get('[autocomplete="current-password"]').attributes('type')).toBe('password');
  view.unmount();
});

it('offers Google only when the server has configured login', async () => {
  SecurityAPI.googleAvailability.mockImplementation(async provider => ({ data: { available: provider !== 'kaderblick' } }));
  const view = openLogin(401);
  await flushPromises();

  expect(view.get('a[href^="/api/auth/google/start"]').text()).toBe('Mit Google anmelden');
  expect(view.get('[autocomplete="current-password"]').exists()).toBe(true);
  view.unmount();
});

it('offers the branded Kaderblick route independently of Google', async () => {
  SecurityAPI.googleAvailability.mockImplementation(async provider => ({ data: { available: provider === 'kaderblick' } }));
  const view = openLogin(401);
  await flushPromises();

  expect(view.find('a[href^="/api/auth/google/start"]').exists()).toBe(false);
  const link = view.get('a[href^="/api/auth/kaderblick/start"]');
  expect(link.get('img[alt=Kaderblick]').attributes('alt')).toBe('Kaderblick');
  view.unmount();
});

it('shows both sign-in options and omits setup text when their configuration is missing', async () => {
  const view = openLogin(401);
  await flushPromises();

  const google = view.get('button.tm-google-sign-in[disabled]');
  const kaderblick = view.get('button.tm-kaderblick-sign-in[disabled]');
  expect(google.text()).toContain('Mit Google anmelden');
  expect(google.get('img').attributes('src')).toBe('/images/google-sign-in.svg');
  expect(kaderblick.get('img[alt=Kaderblick]').attributes('alt')).toBe('Kaderblick');
  expect(view.text()).not.toContain('noch nicht eingerichtet');
  view.unmount();
});
