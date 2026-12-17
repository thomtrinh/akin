// Bridge Interactive (bridgedataoutput.com), the RESO Web API platform used by SWFLA MLS / NABOR.
// Secret: BRIDGE_SERVER_TOKEN, the application's server token from Bridge's API Access page.
// Bridge's own test datasets: test, test_sd, test_sf (active listings only, made-up places).

export default {
  name: 'Bridge',
  secret: 'BRIDGE_SERVER_TOKEN',
  serviceUrl: (dataset) => `https://api.bridgedataoutput.com/api/v2/OData/${encodeURIComponent(dataset)}`,
  headers: (token) => ({ Authorization: `Bearer ${token}` }),
  maxPageSize: 200,
  // Bridge returns photos inside each listing when Media is in $select; it doesn't accept $expand=Media.
  media: 'embedded',
};
