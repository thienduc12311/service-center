import { Linking, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { BrandMark } from './BrandMark';
import { Button, Screen } from './ui';
import type { Theme } from '../lib/theme';
import { useThemedStyles } from '../lib/useTheme';

export interface UpdateRequiredProps {
  storeUrl: string | null;
}

/** Shown instead of the whole app when this build is older than the supported minimum. */
export const UpdateRequired = ({ storeUrl }: UpdateRequiredProps) => {
  const { t } = useTranslation('common');
  const styles = useThemedStyles(makeStyles);
  return (
    <Screen safeTop>
      <View style={styles.container}>
        <BrandMark size={72} />
        <Text accessibilityRole="header" style={styles.title}>{t('appUpdate.requiredTitle')}</Text>
        <Text style={styles.body}>{storeUrl ? t('appUpdate.requiredBody') : t('appUpdate.requiredNoStore')}</Text>
        {storeUrl ? (
          <View style={styles.action}>
            <Button title={t('appUpdate.updateNow')} onPress={() => void Linking.openURL(storeUrl)} />
          </View>
        ) : null}
      </View>
    </Screen>
  );
};

const makeStyles = (theme: Theme) =>
  StyleSheet.create({
    container: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: theme.space.md,
      padding: theme.space.xl,
      width: '100%',
      maxWidth: 520,
      alignSelf: 'center',
    },
    title: { ...theme.type.display, color: theme.color.ink, textAlign: 'center', marginTop: theme.space.md },
    body: { ...theme.type.body, color: theme.color.inkMuted, textAlign: 'center' },
    action: { alignSelf: 'stretch', marginTop: theme.space.md },
  });
