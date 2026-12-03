"""Bot simples que baixa todas as mídias de um canal e o ícone do servidor.

Uso no Discord:
    !baixar            -> baixa as mídias do canal atual
    !baixar #canal     -> baixa as mídias do canal mencionado
"""

import os
import re
from pathlib import Path

import discord
from discord.ext import commands

TOKEN = os.getenv("DISCORD_TOKEN")
PASTA_BASE = Path(os.getenv("PASTA_DOWNLOADS", "downloads"))

intents = discord.Intents.default()
intents.message_content = True  # necessário para ler os comandos com prefixo
bot = commands.Bot(command_prefix="!", intents=intents)


def nome_seguro(texto: str) -> str:
    """Remove caracteres inválidos para nomes de arquivo/pasta."""
    return re.sub(r'[<>:"/\\|?*\x00-\x1f]', "_", texto).strip() or "sem_nome"


@bot.event
async def on_ready():
    print(f"Logado como {bot.user} (id: {bot.user.id})")


@bot.command(name="baixar")
@commands.has_permissions(manage_messages=True)
async def baixar(ctx: commands.Context, canal: discord.TextChannel = None):
    canal = canal or ctx.channel
    guild = ctx.guild

    pasta_servidor = PASTA_BASE / nome_seguro(f"{guild.name}_{guild.id}")
    pasta_canal = pasta_servidor / nome_seguro(canal.name)
    pasta_canal.mkdir(parents=True, exist_ok=True)

    aviso = await ctx.send(f"⏳ Baixando mídias de {canal.mention}...")

    # Foto de perfil (ícone) do servidor
    if guild.icon:
        ext = "gif" if guild.icon.is_animated() else "png"
        await guild.icon.with_size(4096).save(pasta_servidor / f"icone_servidor.{ext}")

    total = 0
    async for msg in canal.history(limit=None, oldest_first=True):
        for anexo in msg.attachments:
            destino = pasta_canal / nome_seguro(f"{msg.id}_{anexo.id}_{anexo.filename}")
            if destino.exists():
                continue
            try:
                await anexo.save(destino)
                total += 1
            except discord.HTTPException as erro:
                print(f"Falha ao baixar {anexo.url}: {erro}")

    await aviso.edit(
        content=f"✅ Pronto! {total} mídia(s) de {canal.mention} salvas em `{pasta_canal}`."
        + (" Ícone do servidor salvo também." if guild.icon else " (servidor sem ícone)")
    )


@baixar.error
async def baixar_erro(ctx: commands.Context, erro: commands.CommandError):
    if isinstance(erro, commands.MissingPermissions):
        await ctx.send("❌ Você precisa da permissão **Gerenciar Mensagens** para usar isso.")
    elif isinstance(erro, commands.BadArgument):
        await ctx.send("❌ Canal inválido. Use `!baixar #canal`.")
    else:
        await ctx.send(f"❌ Erro: {erro}")
        raise erro


if __name__ == "__main__":
    if not TOKEN:
        raise SystemExit("Defina a variável de ambiente DISCORD_TOKEN com o token do bot.")
    bot.run(TOKEN)
