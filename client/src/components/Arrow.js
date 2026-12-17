import Svg, { Path } from 'react-native-svg';

import { colors } from '../theme';

export default function Arrow({ back = false }) {
  return (
    <Svg width={23} height={23} viewBox="0 0 24 24" aria-hidden>
      <Path d={back ? 'M20 12H4m7-7-7 7 7 7' : 'M4 12h16m-7-7 7 7-7 7'}
        stroke={colors.onPrimary} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </Svg>
  );
}
