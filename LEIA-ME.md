# Sabão do Ingá: cobrança do fiado

- `app/`: aplicativo em React Native (Expo SDK 58), guarda tudo no celular com SQLite
- `server/`: servidor em Node (Fastify + SQLite), guarda uma cópia e leva os dados para outro aparelho

O app funciona sem o servidor. A cópia é ligada em **Resumo > Avisos e cópia dos dados**.

## Ver no computador

```
cd app
npm install
npm run web
```

No navegador não existem avisos nem SQLite; ele serve só para conferir as telas.

## Instalar no celular do Henrique (Android)

Precisa de uma conta gratuita em expo.dev. O APK é montado na nuvem.

```
cd app
npx eas-cli@latest login
npx eas-cli@latest build --platform android --profile celular
```

No fim aparece um link para baixar e instalar o APK.

## Ligar o servidor

Precisa do Node 24 ou mais novo.

```
cd server
npm install
npm run criar-usuario
npm start
```

| Variável  | Padrão         | Para que serve                                          |
|-----------|----------------|---------------------------------------------------------|
| `PORT`    | `3333`         | porta                                                   |
| `DB_PATH` | `dados.sqlite` | arquivo do banco; ponha em um disco que não seja apagado |
| `ORIGINS` | vazio          | endereços liberados para o navegador, separados por vírgula |

O servidor guarda CPF, telefone e endereço de clientes. Publique só com HTTPS (o Android recusa `http://` no APK)
e faça cópia de segurança do arquivo do banco. Não existe cadastro aberto: usuários são criados só pelo comando acima.

## Como a sincronização decide

Cada cidade, cliente, cartão e produto tem a hora da última alteração. Se o mesmo cartão for mudado em dois celulares
sem internet, vale a alteração mais recente do cartão inteiro.

## Testes

```
cd server; npm test; npm run typecheck
cd app;    npm test; npm run typecheck
```
