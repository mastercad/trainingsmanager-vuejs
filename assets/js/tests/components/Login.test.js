import { mount } from '@vue/test-utils';
import Login from '../../views/Login.vue';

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
