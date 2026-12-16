import { permanentRedirect } from 'next/navigation';

/**
 * Subsidy guidance now lives on /schemes, with one checked guide per scheme at /schemes/<slug>.
 * This page used to repeat unchecked figures (e.g. PM-KISAN for "all farmers") with "Apply Now" buttons.
 */
export default function SubsidiesPage() {
  permanentRedirect('/schemes');
}
