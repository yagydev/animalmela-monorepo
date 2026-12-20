import type { Slot } from '../forecast';
import { indiaDay } from '../mandi';
import { translator, type Language } from './language';

export function forecastSummary(town: string, slots: Slot[], lang: Language, now = Date.now()) {
  const t = translator(lang);
  const day = slots[0].day;
  const today = indiaDay(now),
    tomorrow = indiaDay(now + 86400000);
  const localDate = new Date(day + 'T12:00:00+05:30').toLocaleDateString(lang + '-IN', {
    day: 'numeric',
    month: 'long',
    timeZone: 'Asia/Kolkata',
  });
  const when =
    day === today
      ? t('today', 'आज', 'ਅੱਜ')
      : day === tomorrow
        ? t('tomorrow', 'कल', 'ਕੱਲ੍ਹ')
        : t('on ' + localDate, localDate + ' को', localDate + ' ਨੂੰ', localDate + ' న');
  const temps = slots.map((s) => Math.round(s.temp));
  const low = Math.min(...temps),
    high = Math.max(...temps);
  const wind = Math.round(Math.max(...slots.map((s) => s.wind)));
  const rain = slots.reduce((n, s) => n + s.rain, 0);
  const chance = Math.max(...slots.map((s) => s.probability ?? 0));
  const wet = rain > 0 || chance >= 20;
  const amount = rain >= 0.1 ? rain.toFixed(1) : '';
  const period = slots[0].probability === null ? 1 : 3;
  const partial = slots.length * period < 24;
  const first = wet
    ? t(
        'Rain is possible in ' + town + ' ' + when + '.',
        when + ' ' + town + ' में बारिश हो सकती है।',
        when + ' ' + town + ' ਵਿੱਚ ਮੀਂਹ ਪੈ ਸਕਦਾ ਹੈ।',
        when + ' ' + town + 'లో వర్షం పడే అవకాశం ఉంది.',
      )
    : t(
        'Rain looks unlikely in ' + town + ' ' + when + '.',
        when + ' ' + town + ' में बारिश की संभावना कम है।',
        when + ' ' + town + ' ਵਿੱਚ ਮੀਂਹ ਪੈਣ ਦੀ ਸੰਭਾਵਨਾ ਘੱਟ ਹੈ।',
        when + ' ' + town + 'లో వర్షం పడే అవకాశం తక్కువ.',
      );
  const timing = t(
    'This forecast covers only part of the day.',
    'यह अनुमान दिन के कुछ घंटों के लिए है।',
    'ਇਹ ਅਨੁਮਾਨ ਦਿਨ ਦੇ ਕੁਝ ਘੰਟਿਆਂ ਲਈ ਹੈ।',
  );
  const temperature =
    low === high
      ? t('around ' + low + '°C', 'लगभग ' + low + '°C', 'ਲਗਭਗ ' + low + '°C', 'సుమారు ' + low + '°C')
      : t(
          'between ' + low + '°C and ' + high + '°C',
          low + '°C से ' + high + '°C के बीच',
          low + '°C ਤੋਂ ' + high + '°C ਵਿਚਕਾਰ',
          low + '°C నుండి ' + high + '°C మధ్య',
        );
  // The provider's probability, stated as a chance and never as a certainty (plan EV-035).
  const known = slots.some((s) => s.probability !== null);
  const likelihood =
    known && chance > 0
      ? t(
          'The chance of rain is up to ' + chance + '%.',
          'बारिश की संभावना ' + chance + '% तक है।',
          'ਮੀਂਹ ਦੀ ਸੰਭਾਵਨਾ ' + chance + '% ਤੱਕ ਹੈ।',
          'వర్షం పడే అవకాశం ' + chance + '% వరకు ఉంది.',
        )
      : '';
  return [
    first,
    likelihood,
    partial ? timing : '',
    amount
      ? t(
          'Expect about ' + amount + ' mm of rain.',
          'लगभग ' + amount + ' मिमी बारिश का अनुमान है।',
          'ਲਗਭਗ ' + amount + ' ਮਿਲੀਮੀਟਰ ਮੀਂਹ ਦਾ ਅਨੁਮਾਨ ਹੈ।',
          'సుమారు ' + amount + ' మి.మీ. వర్షం అంచనా.',
        )
      : '',
    t(
      'Temperatures should be ' + temperature + '. Winds could reach ' + wind + ' km/h.',
      'तापमान ' + temperature + ' रह सकता है। हवा की रफ्तार ' + wind + ' किमी प्रति घंटा तक हो सकती है।',
      'ਤਾਪਮਾਨ ' +
        temperature +
        ' ਰਹਿ ਸਕਦਾ ਹੈ। ਹਵਾ ਦੀ ਰਫ਼ਤਾਰ ' +
        wind +
        ' ਕਿਲੋਮੀਟਰ ਪ੍ਰਤੀ ਘੰਟਾ ਤੱਕ ਹੋ ਸਕਦੀ ਹੈ।',
      'ఉష్ణోగ్రత ' + temperature + ' ఉండవచ్చు. గాలి వేగం గంటకు ' + wind + ' కి.మీ. వరకు ఉండవచ్చు.',
    ),
    wet
      ? t(
          'Keep harvested crops covered if you leave them outside.',
          'बाहर रखी कटी फसल को ढककर रखें।',
          'ਬਾਹਰ ਰੱਖੀ ਵੱਢੀ ਫ਼ਸਲ ਢੱਕ ਕੇ ਰੱਖੋ।',
        )
      : '',
  ]
    .filter(Boolean)
    .join(' ');
}
