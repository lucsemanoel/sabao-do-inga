import { Image, View } from 'react-native';

export const Logo = ({ height }: { height: number }) => (
  <Image
    source={require('../../assets/logo.png')} accessibilityLabel="Sabão do Ingá, outro melhor não há"
    resizeMode="contain" style={{ height, width: height * 1.986, alignSelf: 'center' }}
  />
);

/** O mascote no cantinho do topo. */
export const Mascot = () => (
  <View style={{ width: 48, height: 48, borderRadius: 14, overflow: 'hidden', backgroundColor: '#fff' }}>
    <Image source={require('../../assets/mascote.png')} accessibilityIgnoresInvertColors style={{ width: 48, height: 48 }} />
  </View>
);
