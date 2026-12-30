<p align="center">
  <img src="app/assets/logo.png" alt="Sabão do Ingá, outro melhor não há" width="420">
</p>

# Sabão do Ingá

Aplicativo de cobrança do fiado para quem vende produtos de limpeza de porta em porta, em várias cidades. Feito em React Native (Expo), com um servidor opcional em Node.js.

O app substitui o cartão de papel: guarda clientes e compras no celular, funciona sem internet, mostra quem está devendo em cada cidade, e avisa de manhã quando há alguém para cobrar. O servidor guarda uma cópia dos dados e os leva para outro aparelho.

---

## Funcionalidades

| Funcionalidade             | Descrição                                                                                                       |
| -------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Receber                    | Pagamento total ou em partes; o que falta pode ganhar uma nova data; pagamento salvo errado pode ser corrigido ou apagado |
| Repassar                   | Muda o dia da cobrança, guarda o histórico e sugere o próximo dia em que já há cobrança naquela cidade; dá para desfazer |
| Avisos no celular          | Notificação local nos dias de cobrança, na hora e com o toque escolhidos, sem precisar de internet                             |
| Cidades e clientes         | Tela inicial com busca e lista de A a Z; cadastro com endereço, telefone, CPF e final do cartão do Bolsa Família              |
| Ficha do cliente           | É o próprio cartão, como o de papel; o mais novo fica em cima e, com tudo pago, aparece um em branco |
| Cartão de compra           | Escreve a quantidade no quadradinho e o valor aparece sozinho; o valor também pode ser digitado; vencimento padrão de 30 dias                  |
| Tipo do produto            | Anota qual sabão ou amaciante o cliente usa: toca no quadradinho ao lado do nome e escolhe ou escreve; com dois ou mais, marca vários tipos e quantos de cada |
| Mensagem no WhatsApp       | Texto pronto conforme o vencimento, que pode ser mudado antes de abrir o WhatsApp                               |
| Produtos e preços          | Inclui, altera, remove e arrasta para mudar a ordem; em cada produto, acrescenta, corrige e apaga as essências; cartões já salvos mantêm o preço antigo                                       |
| Resumo                     | Total a receber, recebido, em atraso e repasse; tocar abre as cidades e, em cada uma, os clientes. Valor por cidade                                                    |
| Venda à vista              | Aba só para o que foi pago na hora, sem cliente; não se mistura com o fiado |
| O que eu vendi             | Quantidade e valor de cada produto e de cada tipo, por dia, semana ou mês; tudo junto, só fiado ou só à vista |
| Cópia em arquivo           | Salva todos os dados em um arquivo .vcf na pasta Sabão do Ingá do celular, como a cópia dos contatos, e traz de volta                                                              |
| Sincronização              | Opcional: envia as mudanças ao servidor quando há internet e recebe as de outro aparelho                        |

---

## Screenshots

Os clientes que aparecem nas telas são inventados.

| Cidades | Cliente | Produtos do cartão |
| ------- | ------- | ------------------ |
| ![Cidades](docs/screenshots/cidades.jpg) | ![Cliente](docs/screenshots/cliente.jpg) | ![Produtos do cartão](docs/screenshots/produtos-do-cartao.jpg) |

| Repassar | Resumo | O que eu vendi |
| -------- | ------ | -------------- |
| ![Repassar](docs/screenshots/repassar.jpg) | ![Resumo](docs/screenshots/resumo.jpg) | ![O que eu vendi](docs/screenshots/vendidos.jpg) |

---

## Endpoints da API

| Método | Endpoint       | Token | Descrição                                                                         |
| ------ | -------------- | ----- | --------------------------------------------------------------------------------- |
| GET    | `/saude`       | Não   | Diz se o servidor está no ar                                                      |
| POST   | `/entrar`      | Não   | Recebe `login` e `password` e devolve o token (máximo de 10 tentativas por minuto) |
| POST   | `/sair`        | Sim   | Encerra o token enviado                                                           |
| POST   | `/sincronizar` | Sim   | Recebe as mudanças do aparelho e devolve as novidades desde o último `cursor`     |

O token vai no cabeçalho `Authorization: Bearer <token>`.

**Como a sincronização decide:** cada cidade, cliente, cartão e produto leva a hora da última alteração. Se o mesmo cartão for mudado em dois celulares sem internet, vale a alteração mais recente do cartão inteiro.

---

## Estrutura do Projeto

```
├── app/                        # Aplicativo (Expo)
│   ├── assets/                 # Logo, mascote e ícones
│   ├── src/
│   │   ├── app/                # Telas (Expo Router)
│   │   │   ├── (tabs)/         # Cidades (tela inicial), À vista, Resumo e Produtos
│   │   │   ├── cidade/[id].tsx # Clientes de uma cidade
│   │   │   ├── cliente/[id].tsx
│   │   │   ├── venda.tsx       # Cadastro de cliente e cartão
│   │   │   ├── lista/[tipo].tsx
│   │   │   ├── vendidos.tsx    # Quanto saiu de cada produto
│   │   │   ├── avisos.tsx      # Hora e toque do aviso
│   │   │   └── ajustes.tsx     # Cópia em arquivo e servidor
│   │   ├── components/         # Botões, calendário e painéis
│   │   └── lib/
│   │       ├── domain.ts       # Regras do fiado: datas, valores, rota e avisos
│   │       ├── store.ts        # Dados em memória e gravação no aparelho
│   │       ├── storage.ts      # SQLite do celular (storage.web.ts no navegador)
│   │       ├── sync.ts         # Conversa com o servidor
│   │       ├── reminders.ts    # Avisos do dia de cobrança
│   │       └── backup.ts       # Cópia em arquivo
│   ├── test/
│   ├── app.json                # Nome, ícone e identificador do app
│   └── eas.json                # Montagem do APK
├── server/                     # Servidor (Fastify)
│   ├── src/
│   │   ├── app.ts              # Rotas e validação
│   │   ├── db.ts               # Banco, senhas e sincronização
│   │   ├── criar-usuario.ts    # Comando que cria usuários
│   │   └── index.ts
│   └── test/
└── docs/screenshots/
```

---

## Tecnologias

**Aplicativo**

- React Native 0.88 e Expo SDK 58
- TypeScript
- Expo Router: navegação
- expo-sqlite: banco de dados no celular
- expo-notifications: avisos locais
- expo-secure-store: guarda o token de acesso
- Reanimated e Gesture Handler: animações e gestos
- Zustand: estado do app

**Servidor**

- Node.js 24 ou mais novo, que roda TypeScript direto
- Fastify 5, com `@fastify/cors` e `@fastify/rate-limit`
- SQLite, pelo módulo `node:sqlite` do próprio Node (ainda experimental)

---

## Como Executar

**1. Clonar o repositório**

```bash
git clone https://github.com/lucsemanoel/sabao-do-inga.git
cd sabao-do-inga
```

**2. Abrir o app**

```bash
cd app
npm install
npx expo start --go
```

Leia o QR code com o Expo Go, com o celular na mesma rede do computador. Para ver no navegador, use `npm run web`; ali não existem avisos, e os dados ficam no próprio navegador.

**3. Ligar o servidor (opcional)**

Em outro terminal, a partir da raiz do projeto:

```bash
cd server
npm install
npm run criar-usuario
npm start
```

| Variável  | Padrão         | Para que serve                                              |
| --------- | -------------- | ----------------------------------------------------------- |
| `PORT`    | `3333`         | Porta do servidor                                           |
| `HOST`    | `0.0.0.0`      | Endereço em que ele escuta                                  |
| `DB_PATH` | `dados.sqlite` | Arquivo do banco; use um disco que não seja apagado         |
| `ORIGINS` | vazio          | Endereços liberados para o navegador, separados por vírgula |

No app, a conta é ligada em **Resumo > Cópia dos dados**.

**4. Gerar o APK**

Precisa de uma conta em [expo.dev](https://expo.dev) com acesso ao projeto. O APK é montado na nuvem, e no fim aparece o link para baixar.

```bash
npm install -g eas-cli
cd app
eas login --device
eas build --platform android --profile celular
```

---

## Cuidados com os dados dos clientes

O app guarda nome, endereço, telefone, CPF, dívidas e o final do cartão do Bolsa Família de pessoas reais.

**Como o projeto protege**

- Não há cadastro aberto no servidor: usuários são criados só pelo comando `criar-usuario`.
- As senhas são guardadas com scrypt e os tokens com SHA-256, nunca em texto puro. Trocar a senha derruba os aparelhos conectados.
- Cada usuário só acessa os próprios registros.
- O banco e os arquivos `.env` estão no `.gitignore`.

**O que cabe a quem usa**

- Publique o servidor somente com HTTPS. O APK não é preparado para endereços `http://`.
- Faça cópia de segurança do arquivo do banco e limite quem tem acesso a ele.
- Use bloqueio de tela no celular: o banco do aparelho não é criptografado pelo app.
- A cópia em arquivo também não é criptografada. Guarde em lugar privado e não mande para outras pessoas.
- Nunca use clientes reais em prints, testes ou exemplos.

**Quando um cliente é excluído:** nome, telefone, CPF, endereço e compras são apagados do celular e, na sincronização seguinte, do servidor e dos outros aparelhos. Fica só um código sem dados pessoais, que serve para avisar da exclusão. As cópias em arquivo e as cópias do banco feitas antes continuam com os dados: apague as que não precisar mais, porque voltar uma cópia antiga também pode trazer o cliente de volta.

---

## Como rodar os testes

A partir da raiz do projeto, depois do `npm install` em cada pasta:

```bash
# Aplicativo
cd app
npm test
npm run typecheck

# Servidor
cd ../server
npm test
npm run typecheck
```

| Onde      | O que os testes cobrem                                                                                                       |
| --------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `app/`    | Datas, valores, máscaras de CPF e telefone, pagamento em partes e corrigido, repasse, ordem das cobranças, avisos, mensagens e cópia em arquivo |
| `server/` | Login, separação entre usuários, conflitos, exclusões, paginação e validação dos dados recebidos                             |

Os testes não abrem as telas. Teclado, gestos, avisos e uso sem internet precisam ser conferidos em um celular.

---

## Licença

O código está público para consulta e portfólio, com todos os direitos reservados: não é permitido copiar, usar ou distribuir sem autorização. O nome, a logo e o mascote pertencem ao dono da marca Sabão do Ingá. Veja o arquivo [LICENSE](LICENSE).

---

## Autor

- [Lucas Emanoel da Silva Freitas](https://www.linkedin.com/in/lucas-emanoel-38a440238/)

---

[Read in English](README.md)
