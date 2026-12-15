import { flushPromises, mount } from '@vue/test-utils';
import Security from '../../controllers/security';

jest.mock('../../controllers/security', () => ({
  __esModule: true, default: { requestPasswordReset: jest.fn(), resetPassword: jest.fn() }
}));

async function render(reset, hash = '') {
  const { default: Recovery } = await import('../../views/PasswordRecovery.vue');
  return mount(Recovery, { props: { reset }, global: {
    mocks: { $route: { hash }, $router: { push: jest.fn() } },
    stubs: { AppLink: true }
  } });
}

it('keeps the recovery address and allows a retry after a network failure', async () => {
  Security.requestPasswordReset.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({});
  const view = await render(false);
  await view.get('input').setValue('person@example.com');
  await view.get('form').trigger('submit');
  await flushPromises();
  expect(view.get('[role="alert"]').text()).toContain('Bitte versuche es erneut');
  expect(view.get('input').element.value).toBe('person@example.com');
  await view.get('form').trigger('submit');
  await flushPromises();
  expect(view.get('[role="status"]').text()).toContain('Wenn zu dieser Adresse ein Konto besteht');
  view.unmount();
});

it('offers a new link when the existing one no longer works', async () => {
  Security.resetPassword.mockRejectedValue({ response: { status: 422, data: { invalidLink: true } } });
  const view = await render(true, '#token=example');
  for (const password of view.findAll('input')) await password.setValue('Lange Beispiel-Passphrase');
  await view.get('form').trigger('submit');
  await flushPromises();
  expect(view.get('[role="alert"]').text()).toContain('ungültig oder abgelaufen');
  expect(view.find('form').exists()).toBe(false);
  view.unmount();
});
