/* Backend connection. These are the project's public (publishable) values,
   safe to ship in the browser: the database only allows reading, placing
   orders and calling a waiter. Kitchen and owner actions need a PIN (kitchen or owner),
   which is checked on the server.
   Delete the url/key to run the app in single-browser demo mode instead. */
window.QRM_CONFIG = {
  url: 'https://blcrumyqrykzbaqccldt.supabase.co',
  key: 'sb_publishable_jq-xG4Fx5TyzuizIeVt5nw_8Mf4PJcy',
  pinHint: 'Demo owner PIN: 1234 · kitchen PIN: 1111'
};
