// Every market the app knows, for Backtest and Live. Used by the server and the browser.
// csv: folder of the price files (backtest). mt5: names brokers use, best first. binance: pair on Binance. fut: the futures contract it follows.
// quote: currency the price is in. lot: units in one lot in the backtest (Live asks the account). cal: trading day, see CALS in time.js.
const FX = (id, description, o = {}) => ({ id, group: 'Forex', description, digits: id.endsWith('JPY') ? 3 : 5, pip: id.endsWith('JPY') ? 0.01 : 0.0001, word: 'pips', lot: 100000, quote: id.slice(3), csv: id, mt5: [id], logo: [id.slice(0, 3), id.slice(3)], ...o });
const IX = (id, description, o) => ({ id, group: 'Indices', description, digits: 2, pip: 1, word: 'points', lot: 1, quote: 'USD', cal: 'cme', ...o });
const CM = (id, description, o) => ({ id, group: 'Metals and energy', description, digits: 2, pip: 0.1, word: 'pips', lot: 100, quote: 'USD', cal: 'cme', csv: id, mt5: [id], ...o });
const CR = (id, description, o) => ({ id, group: 'Crypto', description, digits: 2, pip: 1, word: 'points', lot: 1, quote: 'USD', cal: 'all', csv: id, mt5: [id], ...o });

export const MARKETS = [
  FX('EURUSD', 'Euro / U.S. Dollar', { major: true, fut: '6E', words: 'fiber' }), FX('GBPUSD', 'British Pound / U.S. Dollar', { major: true, fut: '6B', words: 'cable' }),
  FX('USDJPY', 'U.S. Dollar / Japanese Yen', { major: true, fut: '6J' }), FX('USDCHF', 'U.S. Dollar / Swiss Franc', { major: true, fut: '6S' }), FX('USDCAD', 'U.S. Dollar / Canadian Dollar', { major: true, fut: '6C' }),
  FX('AUDUSD', 'Australian Dollar / U.S. Dollar', { major: true, fut: '6A' }), FX('NZDUSD', 'New Zealand Dollar / U.S. Dollar', { major: true, fut: '6N' }),
  FX('EURGBP', 'Euro / British Pound'), FX('EURJPY', 'Euro / Japanese Yen'), FX('GBPJPY', 'British Pound / Japanese Yen'), FX('AUDJPY', 'Australian Dollar / Japanese Yen'), FX('CADJPY', 'Canadian Dollar / Japanese Yen'), FX('CHFJPY', 'Swiss Franc / Japanese Yen'), FX('NZDJPY', 'New Zealand Dollar / Japanese Yen'),
  FX('EURAUD', 'Euro / Australian Dollar'), FX('EURCAD', 'Euro / Canadian Dollar'), FX('EURNZD', 'Euro / New Zealand Dollar'), FX('GBPAUD', 'British Pound / Australian Dollar'), FX('GBPCAD', 'British Pound / Canadian Dollar'), FX('GBPCHF', 'British Pound / Swiss Franc'),
  FX('AUDCAD', 'Australian Dollar / Canadian Dollar'), FX('AUDNZD', 'Australian Dollar / New Zealand Dollar'), FX('NZDCAD', 'New Zealand Dollar / Canadian Dollar'),
  IX('NAS100', 'Nasdaq 100', { csv: 'NASDAQ', mt5: ['NAS100', 'USTEC', 'US100', 'NDX100', 'USTECH100', 'USTECH', 'NASDAQ100'], fut: 'NQ', words: 'mnq e-mini emini nasdaq us100 ustec nq1!', logo: ['100', 'US'] }),
  IX('SPX500', 'S&P 500', { csv: 'SP500', mt5: ['SPX500', 'US500', 'SP500', 'USA500'], fut: 'ES', words: 'mes e-mini emini esp sp500 us500 spy es1!', logo: ['500', 'US'] }),
  IX('US30', 'Dow Jones 30', { csv: 'US30', mt5: ['US30', 'DJ30', 'WS30', 'DJI30', 'USA30'], fut: 'YM', words: 'mym dow jones dji e-mini emini', logo: ['30', 'US'] }),
  IX('US2000', 'Russell 2000', { mt5: ['US2000', 'RUS2000', 'USSMALL2000', 'RTY'], fut: 'RTY', words: 'm2k russell small cap e-mini emini', logo: ['2K', 'US'] }),
  IX('GER40', 'Germany 40 (DAX)', { csv: 'GER40', mt5: ['GER40', 'DE40', 'DAX40', 'GER30', 'DE30'], quote: 'EUR', fut: 'FDAX', words: 'dax de40', logo: ['40', 'DE'] }),
  IX('UK100', 'UK 100 (FTSE)', { csv: 'UK100', mt5: ['UK100', 'FTSE100'], quote: 'GBP', words: 'ftse', logo: ['100', 'GBP'] }),
  IX('JP225', 'Japan 225 (Nikkei)', { csv: 'JP225', mt5: ['JP225', 'JPN225', 'JAP225', 'NIKKEI225'], quote: 'JPY', words: 'nikkei', logo: ['225', 'JPY'] }),
  CM('XAUUSD', 'Gold / U.S. Dollar', { mt5: ['XAUUSD', 'GOLD'], fut: 'GC', words: 'mgc gold', logo: ['Au', 'USD'] }), CM('XAGUSD', 'Silver / U.S. Dollar', { digits: 3, pip: 0.01, lot: 5000, mt5: ['XAGUSD', 'SILVER'], fut: 'SI', words: 'silver sil', logo: ['Ag', 'USD'] }),
  CM('XPTUSD', 'Platinum / U.S. Dollar', { fut: 'PL', words: 'platinum', logo: ['Pt', 'USD'] }), CM('XAUEUR', 'Gold / Euro', { quote: 'EUR', words: 'gold', logo: ['Au', 'EUR'] }),
  CM('WTI', 'Crude Oil WTI', { digits: 3, pip: 0.01, lot: 1000, mt5: ['WTI', 'USOIL', 'XTIUSD', 'WTIUSD', 'USOUSD', 'USOILCASH', 'CRUDEOIL'], fut: 'CL', words: 'mcl oil usoil crude', logo: ['oil', 'US'] }), CM('BRENT', 'Crude Oil Brent', { digits: 3, pip: 0.01, lot: 1000, mt5: ['BRENT', 'UKOIL', 'XBRUSD', 'BRENTUSD', 'UKOUSD'], words: 'oil ukoil', logo: ['oil', 'GBP'] }),
  CM('NATGAS', 'Natural Gas', { digits: 4, pip: 0.001, lot: 10000, mt5: ['NATGAS', 'XNGUSD', 'NGAS', 'NATGASUSD'], fut: 'NG', words: 'gas', logo: ['gas', 'US'] }),
  CR('BTCUSD', 'Bitcoin / U.S. Dollar', { binance: 'BTCUSDT', fut: 'BTC', words: 'bitcoin btcusdt', logo: ['btc', 'USD'] }), CR('ETHUSD', 'Ethereum / U.S. Dollar', { pip: 0.1, binance: 'ETHUSDT', fut: 'ETH', words: 'ethereum ethusdt ether', logo: ['eth', 'USD'] }),
];
export const GROUPS = ['Forex', 'Indices', 'Metals and energy', 'Crypto'];
export const marketById = id => MARKETS.find(m => m.id === id);
// Matches name, description, futures contract and nicknames. The best match comes first.
export function searchMarkets(q, list = MARKETS) {
  q = q.trim().toLowerCase().replace(/[\/\s]/g, ''); if (!q) return list;
  const score = m => { const id = m.id.toLowerCase(), f = (m.fut || '').toLowerCase(), w = (m.words || '').split(' '); return id === q || f === q ? 0 : id.startsWith(q) ? 1 : f && (f + '1!').startsWith(q) ? 2 : w.some(x => x.startsWith(q)) ? 3 : m.description.toLowerCase().split(/[\s/()]+/).some(x => x.startsWith(q)) ? 4 : id.includes(q) ? 5 : m.description.toLowerCase().replace(/[\/\s]/g, '').includes(q) ? 6 : 9; };
  return list.map((m, i) => [score(m), i, m]).filter(x => x[0] < 9).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]);
}
