/* Estado (UF) do visitante pelo IP — usado pela faixa de frete grátis (protótipo).
   A Vercel já manda a geolocalização do IP nos cabeçalhos da requisição:
   não chama nenhum serviço de fora e não guarda o IP. */
module.exports = function handler(req, res) {
  var country = req.headers['x-vercel-ip-country'] || null;
  var region = req.headers['x-vercel-ip-country-region'] || null;
  res.setHeader('Cache-Control', 'private, no-store');
  res.status(200).json({ country: country, uf: country === 'BR' && region ? String(region).toUpperCase() : null });
};
