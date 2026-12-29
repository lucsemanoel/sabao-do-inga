import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState, type ComponentProps, type ComponentRef, type ReactNode, type Ref } from 'react';
import {
  KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
  type StyleProp, type TextProps, type TextStyle, type ViewStyle,
} from 'react-native';
import Animated, { SlideInDown, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { digits, normalize } from '../lib/domain';
import { color, font, MAX_WIDTH } from '../lib/theme';
import { buzz } from '../lib/ui-store';
import { Mascot } from './Logo';

export type IconName = ComponentProps<typeof Ionicons>['name'];

const text = StyleSheet.create({
  hero: { fontFamily: font.title, fontSize: 40, lineHeight: 50 },
  title: { fontFamily: font.title, fontSize: 24, lineHeight: 32 },
  heading: { fontFamily: font.title, fontSize: 19, lineHeight: 26 },
  strong: { fontFamily: font.strong, fontSize: 16, lineHeight: 22 },
  body: { fontFamily: font.body, fontSize: 16, lineHeight: 22 },
  small: { fontFamily: font.body, fontSize: 14, lineHeight: 19 },
});

export function T({
  v = 'body', c = color.ink, style, ...props
}: TextProps & { v?: keyof typeof text; c?: string }) {
  return <Text maxFontSizeMultiplier={1.3} {...props} style={[text[v], { color: c }, style]} />;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** Botão que afunda de leve ao toque. */
export function Tap({
  children, onPress, label, style, disabled, selected,
}: {
  children: ReactNode; onPress: () => void; label?: string; style?: StyleProp<ViewStyle>;
  disabled?: boolean; selected?: boolean;
}) {
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPressIn={() => (scale.value = withTiming(0.96, { duration: 80 }))}
      onPressOut={() => (scale.value = withSpring(1))}
      onPress={() => {
        buzz.tap();
        onPress();
      }}
      style={[style, animated, disabled && { opacity: 0.45 }]}
    >
      {children}
    </AnimatedPressable>
  );
}

const TONES = {
  primary: { bg: color.blue, fg: '#fff', border: color.blue },
  success: { bg: color.green, fg: '#fff', border: color.green },
  warn: { bg: color.surface, fg: color.orange, border: color.orange },
  plain: { bg: color.surface, fg: color.blue, border: color.line },
  danger: { bg: color.red, fg: '#fff', border: color.red },
};

export function Btn({
  title, icon, tone = 'primary', compact, ...props
}: {
  title: string; icon?: IconName; tone?: keyof typeof TONES; compact?: boolean;
  onPress: () => void; disabled?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const t = TONES[tone];
  return (
    <Tap
      {...props}
      label={title}
      style={[s.btn, { backgroundColor: t.bg, borderColor: t.border, minHeight: compact ? 46 : 54 }, props.style]}
    >
      {icon && <Ionicons name={icon} size={20} color={t.fg} />}
      <T v="strong" c={t.fg} numberOfLines={1}>{title}</T>
    </Tap>
  );
}

export function IconBtn({
  icon, label, onPress, tint = color.blue, bg = color.blueSoft,
}: { icon: IconName; label: string; onPress: () => void; tint?: string; bg?: string }) {
  return (
    <Tap onPress={onPress} label={label} style={[s.iconBtn, { backgroundColor: bg }]}>
      <Ionicons name={icon} size={22} color={tint} />
    </Tap>
  );
}

export function Chip({ title, selected, onPress }: { title: string; selected?: boolean; onPress: () => void }) {
  return (
    <Tap onPress={onPress} label={title} selected={selected} style={[s.chip, selected && s.chipOn]}>
      <T v="strong" style={{ fontSize: 15 }} c={selected ? '#fff' : color.blue}>{title}</T>
    </Tap>
  );
}

export function Tag({ children, tone = 'blue' }: { children: string; tone?: 'blue' | 'orange' | 'green' | 'red' }) {
  const bg = { blue: color.blueSoft, orange: color.orangeSoft, green: color.greenSoft, red: color.redSoft }[tone];
  return (
    <View style={[s.tag, { backgroundColor: bg }]}>
      <T v="strong" c={color[tone]} style={{ fontSize: 13, lineHeight: 17 }}>{children}</T>
    </View>
  );
}

export function Panel({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.panel, style]}>{children}</View>;
}

export function Field({
  label, hideLabel, grow, inline, upper, inputStyle, ref, ...props
}: Omit<ComponentProps<typeof TextInput>, 'style' | 'ref'> & {
  label: string; hideLabel?: boolean;
  /** Mostra tudo em maiúsculo. Quem salva também converte. */
  upper?: boolean;
  /** Abre outra linha quando o texto não cabe. O Enter não quebra linha. */
  grow?: boolean;
  /** Nome e texto na mesma linha, como no cartão de papel. */
  inline?: boolean; inputStyle?: StyleProp<TextStyle>; ref?: Ref<ComponentRef<typeof TextInput>>;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={inline ? s.cardRow : { gap: 5, flexShrink: 1 }}>
      {!hideLabel && (
        <T v="small" c={focused ? color.blue : color.muted} style={inline && s.cardLabel}>{label}</T>
      )}
      <TextInput
        ref={ref}
        accessibilityLabel={label}
        placeholderTextColor="#74879A"
        maxFontSizeMultiplier={1.3}
        {...(upper && { autoCapitalize: 'characters' })}
        {...props}
        {...(grow && {
          multiline: true, numberOfLines: Platform.OS === 'web' ? 1 : undefined, submitBehavior: 'blurAndSubmit', returnKeyType: 'done', scrollEnabled: false,
          onChangeText: (value: string) => props.onChangeText?.(value.replace(/\s*\n\s*/g, ' ')),
        })}
        onFocus={(e) => { setFocused(true); props.onFocus?.(e); }}
        onBlur={(e) => { setFocused(false); props.onBlur?.(e); }}
        style={[s.input, grow && s.inputGrow, focused && s.inputOn, inline && s.inputInline, upper && !!props.value && { textTransform: 'uppercase' }, inputStyle]}
      />
    </View>
  );
}

const centsText = (cents: number) =>
  `${String(Math.floor(cents / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${String(cents % 100).padStart(2, '0')}`;

/** Digita só os números: 5000 vira 50,00. */
export function MoneyField({
  label, hideLabel, placeholder = '0,00', cents, onChange, autoFocus, inputStyle,
}: { inputStyle?: StyleProp<TextStyle>; label: string; hideLabel?: boolean; placeholder?: string; cents: number; onChange: (cents: number) => void; autoFocus?: boolean }) {
  return (
    <Field
      label={label}
      hideLabel={hideLabel}
      autoFocus={autoFocus}
      value={cents ? centsText(cents) : ''}
      placeholder={placeholder}
      keyboardType="number-pad"
      inputMode="numeric"
      onChangeText={(value) => onChange(Number(digits(value).slice(0, 8)))}
      inputStyle={[{ textAlign: 'right', fontFamily: font.strong }, inputStyle]}
    />
  );
}

export function Search({
  value, onChange, placeholder,
}: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <View style={s.search}>
      <Ionicons name="search" size={20} color={color.muted} />
      <TextInput
        accessibilityLabel={placeholder}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={color.muted}
        autoCorrect={false}
        maxFontSizeMultiplier={1.3}
        style={s.searchInput}
      />
      {!!value && (
        <Pressable accessibilityLabel="Limpar busca" hitSlop={12} onPress={() => onChange('')}>
          <Ionicons name="close-circle" size={22} color={color.muted} />
        </Pressable>
      )}
    </View>
  );
}
export const matches = (value: string, query: string) => normalize(value).includes(normalize(query));

export function Empty({ icon, title, children }: { icon: IconName; title: string; children?: ReactNode }) {
  return (
    <View style={s.empty}>
      <Ionicons name={icon} size={44} color={color.blue} />
      <T v="heading" style={{ textAlign: 'center' }}>{title}</T>
      {typeof children === 'string' ? <T c={color.muted} style={{ textAlign: 'center' }}>{children}</T> : children}
    </View>
  );
}

export const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

/** Faixa azul do topo, igual em todas as telas. */
export function Header({
  title, subtitle, back, mascot, right, children,
}: { title: string; subtitle?: string; back?: boolean; mascot?: boolean; right?: ReactNode; children?: ReactNode }) {
  const { top } = useSafeAreaInsets();
  return (
    <View style={{ backgroundColor: color.blueDeep, paddingTop: top + 10, paddingBottom: 14 }}>
      <View style={[s.column, { gap: 12 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          {back && <IconBtn icon="arrow-back" label="Voltar" onPress={goBack} tint="#fff" bg="#ffffff22" />}
          {mascot && <Mascot />}
          <View style={{ flex: 1 }}>
            <T v="title" c="#fff" accessibilityRole="header">{title}</T>
            {!!subtitle && <T v="small" c="#C5DDF1">{subtitle}</T>}
          </View>
          {right}
        </View>
        {children}
      </View>
    </View>
  );
}

export function Body({ children, gap = 14 }: { children: ReactNode; gap?: number }) {
  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingVertical: 16, paddingBottom: 40 }}>
      <View style={[s.column, { gap }]}>{children}</View>
    </ScrollView>
  );
}

export function Sheet({
  open, onClose, title, children,
}: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const { bottom } = useSafeAreaInsets();
  return (
    <Modal
      visible={open} transparent animationType="fade" onRequestClose={onClose}
      statusBarTranslucent navigationBarTranslucent
    >
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable accessibilityLabel="Fechar" style={s.backdrop} onPress={onClose} />
        <Animated.View entering={SlideInDown.duration(240)} style={s.sheet}>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ padding: 20, paddingBottom: bottom + 20, gap: 14 }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <T v="title" style={{ flex: 1 }}>{title}</T>
              <IconBtn icon="close" label="Fechar" onPress={onClose} />
            </View>
            {children}
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export const s = StyleSheet.create({
  column: { width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center', paddingHorizontal: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  btn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    paddingHorizontal: 14, borderRadius: 14, borderWidth: 1.5,
  },
  iconBtn: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  chip: {
    minHeight: 44, minWidth: 44, paddingHorizontal: 14, borderRadius: 22, alignItems: 'center', justifyContent: 'center',
    backgroundColor: color.blueSoft,
  },
  chipOn: { backgroundColor: color.blue },
  tag: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 8, alignSelf: 'flex-start' },
  panel: { backgroundColor: color.surface, borderRadius: 18, padding: 16, gap: 12 },
  input: {
    minHeight: 50, borderRadius: 12, borderWidth: 1.5, borderColor: color.line, backgroundColor: color.surface,
    paddingHorizontal: 14, fontFamily: font.body, fontSize: 17, color: color.ink, width: '100%',
  },
  paper: { backgroundColor: color.paper, borderRadius: 18, borderWidth: 2, borderColor: '#C9D8E3', padding: 14 },
  cardRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, borderBottomWidth: 1, borderBottomColor: color.line,
  },
  cardLabel: { fontFamily: font.strong, fontSize: 13, textTransform: 'uppercase' },
  inputInline: {
    flex: 1, width: 'auto', minWidth: 0, borderWidth: 0, paddingHorizontal: 4, backgroundColor: 'transparent', fontFamily: font.strong,
  },
  inputGrow: {
    paddingVertical: 12, textAlignVertical: 'center',
    // No navegador, o campo só cresce com esta regra do CSS.
    ...(Platform.OS === 'web' && ({ fieldSizing: 'content', resize: 'none' } as object)),
  },
  inputOn: { borderColor: color.blue, backgroundColor: '#F6FAFE' },
  search: {
    flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#fff', borderRadius: 14,
    paddingHorizontal: 14, minHeight: 50,
  },
  searchInput: { flex: 1, minHeight: 50, minWidth: 0, fontFamily: font.body, fontSize: 17, color: color.ink },
  empty: { alignItems: 'center', gap: 10, paddingVertical: 36, paddingHorizontal: 20 },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: '#04182bAA' },
  sheet: {
    backgroundColor: color.surface, borderTopLeftRadius: 26, borderTopRightRadius: 26, maxHeight: '90%',
    width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center',
  },
});
