import axios from "axios";

const publicClient = axios.create();

export default {
  googleAvailability(provider = 'google') {
    return publicClient.get(`/api/auth/${provider}/availability`);
  },
  finishGoogleLogin(provider = 'google') {
    return publicClient.post(`/api/auth/${provider}/finish`);
  },
  requestPasswordReset(email, redirect) {
    return publicClient.post('/api/account/password/request', { email, ...(redirect ? { redirect } : {}) });
  },
  resetPassword(token, password) {
    return publicClient.post('/api/account/password/reset', { token, password });
  },
  createAccount(account) {
    return publicClient.post('/api/account/register', account);
  },
  register(email, login, firstName, lastName, firstPassword, secondPassword) {
    return axios.post("/register", {
      email: email,
      login: login,
      firstName: firstName,
      lastName: lastName,
      plainPassword: {
        first: firstPassword,
        second: secondPassword
      }
    });
  },
  login(login, password) {
    return axios.post("/api/login_check", {
      email: login,
      password: password
    });
  },
  refresh(refreshToken) {
    return publicClient.post("/api/token/refresh", {
      refresh_token: refreshToken
    });
  },
  logout() {
    return axios.post("/logout");
  }
};
