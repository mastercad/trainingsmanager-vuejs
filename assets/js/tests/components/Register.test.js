jest.mock('../../controllers/security', () => ({
  __esModule: true, default: { createAccount: jest.fn() }
}));

import { flushPromises, mount } from '@vue/test-utils';
import Security from '../../controllers/security';
import Register from '../../views/Register.vue';

const push = jest.fn();

function render() {
  return mount(Register, { global: {
    mocks: {
      $route: { query: { redirect: '/training?start=beispiel' } },
      $router: { push },
      $store: { getters: { 'security/isAuthenticated': false } }
    },
    stubs: { AppLink: true }
  } });
}

async function fill(view, confirmation = 'Beispiel-Passphrase 123') {
  await view.get('[autocomplete="given-name"]').setValue('Tina');
  await view.get('[autocomplete="family-name"]').setValue('Beispiel');
  await view.get('[autocomplete="email"]').setValue('tina@example.com');
  const passwords = view.findAll('[autocomplete="new-password"]');
  await passwords[0].setValue('Beispiel-Passphrase 123');
  await passwords[1].setValue(confirmation);
}

beforeEach(() => jest.clearAllMocks());

it('explains a mismatch without sending the registration', async () => {
  const view = render();
  await fill(view, 'Anderes Passwort');
  await view.get('form').trigger('submit');
  expect(view.text()).toContain('Die beiden Passwörter stimmen nicht überein.');
  expect(Security.createAccount).not.toHaveBeenCalled();
  view.unmount();
});

it('preserves the email and displays the rejected field instead of redirecting', async () => {
  Security.createAccount.mockRejectedValue({ response: { status: 422, data: { errors: { email: 'Das Konto konnte nicht angelegt werden.' } } } });
  const view = render();
  await fill(view);
  await view.get('form').trigger('submit');
  await flushPromises();

  expect(view.text()).toContain('Das Konto konnte nicht angelegt werden.');
  expect(view.get('[autocomplete="email"]').element.value).toBe('tina@example.com');
  expect(push).not.toHaveBeenCalled();
  view.unmount();
});

it('takes a newly registered user to sign in and retains the original training destination', async () => {
  Security.createAccount.mockResolvedValue({});
  const view = render();
  await fill(view);
  await view.get('form').trigger('submit');
  await flushPromises();

  expect(push).toHaveBeenCalledWith({ path: '/login', query: { registered: '1', redirect: '/training?start=beispiel' } });
  expect(Security.createAccount).toHaveBeenCalledWith({
    firstName: 'Tina', lastName: 'Beispiel', email: 'tina@example.com',
    plainPassword: { first: 'Beispiel-Passphrase 123', second: 'Beispiel-Passphrase 123' }
  });
  view.unmount();
});
