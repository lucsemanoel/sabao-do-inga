import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useRef, useState } from 'react';
import { PanResponder, Platform, StyleSheet, View } from 'react-native';
import { Body, Btn, Field, Header, IconBtn, MoneyField, Panel, s, Sheet, T, Tap } from '../../components/ui';
import { cleanDetails, detailOptions, formatMoney, moveProduct, type Product } from '../../lib/domain';
import { newId, useData, write } from '../../lib/store';
import { color } from '../../lib/theme';
import { buzz, showToast } from '../../lib/ui-store';

/** As essências do produto: escrever por cima corrige, a lixeira apaga e o + acrescenta. Só vale ao salvar. */
function DetailList({ list, extra, onChange }: { list: string[]; extra: string; onChange: (list: string[], extra: string) => void }) {
  const add = () => { if (extra.trim()) onChange([...list, extra.trim()], ''); };
  return (
    <View style={{ gap: 8 }}>
      <T v="heading">Essências</T>
      {list.map((text, i) => (
        <View key={i} style={s.row}>
          <View style={{ flex: 1 }}>
            <Field label={`Essência ${i + 1}`} hideLabel upper value={text} onChangeText={(x) => onChange(list.map((old, n) => (n === i ? x : old)), extra)} />
          </View>
          <IconBtn icon="trash-outline" label={`Apagar ${text}`} onPress={() => onChange(list.filter((_, n) => n !== i), extra)} />
        </View>
      ))}
      <View style={s.row}>
        <View style={{ flex: 1 }}>
          <Field
            label="Nova essência" hideLabel upper placeholder="Nova essência" value={extra} onChangeText={(x) => onChange(list, x)}
            returnKeyType="done" submitBehavior="submit" onSubmitEditing={add}
          />
        </View>
        <IconBtn icon="add" label="Acrescentar essência" onPress={add} />
      </View>
    </View>
  );
}

function ProductForm({ product, isNew, onClose }: { product: Product; isNew: boolean; onClose: () => void }) {
  const [name, setName] = useState(product.name);
  const [priceCents, setPrice] = useState(product.priceCents);
  const { cards } = useData();
  const [first] = useState(() => detailOptions(cards, product));
  const [list, setList] = useState(first);
  const [extra, setExtra] = useState('');
  const save = () => {
    const details = cleanDetails([...list, extra]);
    // Sem mudança nas essências, elas continuam vindo sozinhas dos cartões.
    const changed = details.join('|') !== first.join('|');
    write({ kind: 'product', data: { ...product, name: name.trim().toUpperCase(), priceCents, ...(changed && { details }) } });
    onClose();
  };
  return (
    <>
      <Field label="Nome" upper value={name} onChangeText={setName} autoFocus={isNew} />
      <MoneyField label="Preço de uma unidade" cents={priceCents} onChange={setPrice} />
      <T v="small" c={color.muted}>Os cartões já salvos não mudam.</T>
      <DetailList list={list} extra={extra} onChange={(l, x) => { setList(l); setExtra(x); }} />
      <Btn
        title="Salvar produto" disabled={!name.trim()} onPress={save}
      />
      {!isNew && (
        <Btn
          title="Excluir da lista" tone="plain"
          onPress={() => {
            write({ kind: 'product', data: product, deleted: true });
            showToast(`${product.name} excluído da lista.`, () => write({ kind: 'product', data: product }));
            onClose();
          }}
        />
      )}
    </>
  );
}

const ROW = 58;

type Move = { start: () => void; move: (dy: number) => void; drop: (dy: number) => void; cancel: () => void };

/** Os três risquinhos. O gesto é criado uma vez só: a lista se redesenha enquanto o dedo anda. */
function Handle({ label, ...on }: Move & { label: string }) {
  const latest = useRef<Move>(on);
  useEffect(() => { latest.current = on; });
  const [pan] = useState(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => latest.current.start(),
    onPanResponderMove: (_, g) => latest.current.move(g.dy),
    onPanResponderRelease: (_, g) => latest.current.drop(g.dy),
    onPanResponderTerminate: () => latest.current.cancel(),
  }));
  return (
    <View {...pan.panHandlers} accessibilityLabel={label} style={v.handle}>
      <Ionicons name="reorder-three" size={28} color={color.muted} />
    </View>
  );
}

/** A lista de produtos. Segurar nos três risquinhos e arrastar muda a ordem, aqui e no cartão. */
function ProductList({ products, onEdit }: { products: Product[]; onEdit: (p: Product) => void }) {
  const [drag, setDrag] = useState<{ from: number; dy: number } | null>(null);
  const target = (from: number, dy: number) => Math.min(products.length - 1, Math.max(0, from + Math.round(dy / ROW)));
  const to = drag && target(drag.from, drag.dy);
  const shift = (i: number) => {
    if (!drag || to === null) return 0;
    if (i === drag.from) return drag.dy;
    if (i > drag.from && i <= to) return -ROW;
    if (i < drag.from && i >= to) return ROW;
    return 0;
  };
  return (
    <Panel style={{ gap: 0, paddingVertical: 6, paddingRight: 4 }}>
      {products.map((p, i) => {
        const held = drag?.from === i;
        return (
          <View key={p.id} style={[v.row, { transform: [{ translateY: shift(i) }] }, held && v.held]}>
            <Tap label={`Editar ${p.name}`} onPress={() => onEdit(p)} style={v.product}>
              <T style={{ flex: 1 }} numberOfLines={2}>{p.name}</T>
              <T v="strong">{formatMoney(p.priceCents)}</T>
            </Tap>
            <Handle
              label={`Mover ${p.name}`}
              start={() => { buzz.tap(); setDrag({ from: i, dy: 0 }); }}
              move={(dy) => setDrag({ from: i, dy })}
              drop={(dy) => {
                write(...moveProduct(products, i, target(i, dy)).map((data) => ({ kind: 'product' as const, data })));
                setDrag(null);
              }}
              cancel={() => setDrag(null)}
            />
          </View>
        );
      })}
    </Panel>
  );
}

export default function Produtos() {
  const { products } = useData();
  const [editing, setEditing] = useState<Product | null>(null);
  const isNew = !!editing && !products.some((p) => p.id === editing.id);
  const close = () => setEditing(null);
  return (
    <View style={{ flex: 1 }}>
      <Header mascot title="Produtos e preços" subtitle="Toque para mudar. Arraste ≡ para ordenar." />
      <Body>
        <ProductList products={products} onEdit={setEditing} />
        <Btn
          title="Novo produto" icon="add" tone="plain"
          onPress={() => setEditing({ id: newId(), name: '', priceCents: 0, order: Math.max(0, ...products.map((p) => p.order)) + 1 })}
        />
      </Body>
      <Sheet open={!!editing} onClose={close} title={isNew ? 'Novo produto' : 'Editar produto'}>
        {editing && <ProductForm product={editing} isNew={isNew} onClose={close} />}
      </Sheet>
    </View>
  );
}

const v = StyleSheet.create({
  row: { height: ROW, flexDirection: 'row', alignItems: 'center' },
  held: { zIndex: 1, backgroundColor: color.blueSoft, borderRadius: 12 },
  product: { flex: 1, height: ROW, flexDirection: 'row', alignItems: 'center', gap: 8 },
  handle: {
    width: 48, height: ROW, alignItems: 'center', justifyContent: 'center',
    // No navegador do celular, sem isto a página rola em vez de arrastar.
    ...(Platform.OS === 'web' && ({ touchAction: 'none', cursor: 'grab', userSelect: 'none' } as object)),
  },
});
