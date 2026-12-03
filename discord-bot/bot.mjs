// Bot simples que baixa todas as mídias de um canal e o ícone do servidor.
//
// Uso no Discord:
//   !baixar          -> baixa as mídias do canal atual
//   !baixar #canal   -> baixa as mídias do canal mencionado

import { Client, GatewayIntentBits, PermissionFlagsBits } from "discord.js";
import { mkdir, writeFile, access } from "node:fs/promises";
import path from "node:path";

const TOKEN = process.env.DISCORD_TOKEN;
const PASTA_BASE = process.env.PASTA_DOWNLOADS || "downloads";

if (!TOKEN) {
  console.error("Defina a variável de ambiente DISCORD_TOKEN com o token do bot.");
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent, // necessário para ler o comando !baixar
  ],
});

// Remove caracteres inválidos para nomes de arquivo/pasta.
const nomeSeguro = (texto) =>
  texto.replace(/[<>:"/\\|?*\x00-\x1f]/g, "_").trim() || "sem_nome";

const existe = (arquivo) =>
  access(arquivo).then(() => true, () => false);

async function baixarArquivo(url, destino) {
  const resposta = await fetch(url);
  if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
  await writeFile(destino, Buffer.from(await resposta.arrayBuffer()));
}

client.once("clientReady", () => {
  console.log(`Logado como ${client.user.tag}`);
});

client.on("messageCreate", async (msg) => {
  if (msg.author.bot || !msg.guild) return;
  if (!msg.content.startsWith("!baixar")) return;

  if (!msg.member.permissions.has(PermissionFlagsBits.ManageMessages)) {
    return msg.reply("❌ Você precisa da permissão **Gerenciar Mensagens** para usar isso.");
  }

  const canal = msg.mentions.channels.first() ?? msg.channel;
  if (!canal.isTextBased() || !canal.messages) {
    return msg.reply("❌ Canal inválido. Use `!baixar #canal`.");
  }

  const guild = msg.guild;
  const pastaServidor = path.join(PASTA_BASE, nomeSeguro(`${guild.name}_${guild.id}`));
  const pastaCanal = path.join(pastaServidor, nomeSeguro(canal.name));
  await mkdir(pastaCanal, { recursive: true });

  const aviso = await msg.reply(`⏳ Baixando mídias de ${canal}...`);

  try {
    // Foto de perfil (ícone) do servidor
    const iconeUrl = guild.iconURL({ size: 4096, extension: "png", forceStatic: false });
    if (iconeUrl) {
      const ext = guild.icon.startsWith("a_") ? "gif" : "png";
      await baixarArquivo(iconeUrl, path.join(pastaServidor, `icone_servidor.${ext}`));
    }

    // Percorre todo o histórico do canal, de 100 em 100 mensagens
    let total = 0;
    let antes;
    while (true) {
      const lote = await canal.messages.fetch({ limit: 100, before: antes });
      if (lote.size === 0) break;

      for (const mensagem of lote.values()) {
        for (const anexo of mensagem.attachments.values()) {
          const destino = path.join(
            pastaCanal,
            nomeSeguro(`${mensagem.id}_${anexo.id}_${anexo.name}`),
          );
          if (await existe(destino)) continue;
          try {
            await baixarArquivo(anexo.url, destino);
            total++;
          } catch (erro) {
            console.error(`Falha ao baixar ${anexo.url}: ${erro.message}`);
          }
        }
      }

      antes = lote.last().id;
      await aviso.edit(`⏳ Baixando mídias de ${canal}... (${total} até agora)`);
    }

    await aviso.edit(
      `✅ Pronto! ${total} mídia(s) de ${canal} salvas em \`${pastaCanal}\`.` +
        (iconeUrl ? " Ícone do servidor salvo também." : " (servidor sem ícone)"),
    );
  } catch (erro) {
    console.error(erro);
    await aviso.edit(`❌ Erro: ${erro.message}`);
  }
});

client.login(TOKEN);
