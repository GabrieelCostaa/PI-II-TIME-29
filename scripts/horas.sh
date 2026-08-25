#!/usr/bin/env bash
# PI-II-TIME-29 - Projeto Integrador II
# Arquivo: scripts/horas.sh
# Autor: Gabriel Costa (@GabrieelCostaa)
# Descrição: Soma as horas apontadas no GitHub Projects e mostra o quanto falta
#            para as 38 horas da Ficha de Atividades Autônomas (escopo 4.6).
#
#            Existe porque os campos de tempo são de TEXTO, no formato "0h30" -
#            escolhido por ser legível para a banca. Campo de texto o GitHub não
#            soma sozinho, então quem soma é este script. Ele também avisa se
#            alguém digitou o tempo num formato que ninguém consegue somar.
#
# Uso:  ./scripts/horas.sh            # tempo gasto (padrão)
#       ./scripts/horas.sh estimado   # tempo estimado
#
# Requer: gh (autenticado) e python3

set -euo pipefail

PROJETO=1
DONO=GabrieelCostaa
CAMPO="${1:-gasto}"

command -v gh >/dev/null || { echo "GitHub CLI (gh) não encontrado: https://cli.github.com"; exit 1; }

gh project item-list "$PROJETO" --owner "$DONO" --limit 200 --format json \
  | CAMPO="$CAMPO" python3 -c '
import json, os, re, sys, collections

META_MIN = 38 * 60          # 38 horas por integrante (escopo 4.6)
campo = "tempo Estimado" if os.environ["CAMPO"].startswith("est") else "tempo Gasto"

def para_minutos(txt):
    """Converte o texto do card em minutos. Aceita 4h, 4h00, 0h30, 4:30 e 45min."""
    t = str(txt).strip().lower().replace(" ", "")
    for padrao in (r"^(\d+)h(\d{1,2})?$", r"^(\d+):(\d{1,2})$"):
        m = re.match(padrao, t)
        if m:
            return int(m.group(1)) * 60 + int(m.group(2) or 0)
    m = re.match(r"^(\d+)min$", t)
    if m:
        return int(m.group(1))
    return None

def formata(minutos):
    return f"{minutos // 60}h{minutos % 60:02d}"

itens = json.load(sys.stdin)["items"]
por_pessoa = collections.defaultdict(int)
invalidos = []

for i in itens:
    valor = i.get(campo)
    if not valor:
        continue
    minutos = para_minutos(valor)
    numero = i.get("content", {}).get("number", "?")
    if minutos is None:
        invalidos.append((numero, valor, i.get("title", "")[:40]))
        continue
    for pessoa in (i.get("assignees") or ["(sem responsável)"]):
        por_pessoa[pessoa] += minutos

rotulo = "ESTIMADO" if campo.endswith("Estimado") else "GASTO"
print(f"\nPI-II-TIME-29 — Tempo {rotulo}    (meta: {formata(META_MIN)} por integrante)\n")

if not por_pessoa:
    print("  Nenhum tempo apontado ainda.\n")
else:
    print("  " + "Integrante".ljust(22) + "Total".rjust(8) + "Falta".rjust(9) + "   Progresso")
    print("  " + "-" * 60)
    for pessoa, minutos in sorted(por_pessoa.items(), key=lambda x: -x[1]):
        falta = max(0, META_MIN - minutos)
        pct = min(100, round(minutos * 100 / META_MIN))
        barra = "#" * (pct // 10) + "." * (10 - pct // 10)
        print(f"  {pessoa:<22}{formata(minutos):>8}{formata(falta):>9}   [{barra}] {pct:>3}%")
    print("  " + "-" * 60)
    print("  " + "TOTAL DO GRUPO".ljust(22) + formata(sum(por_pessoa.values())).rjust(8) + "\n")

if invalidos:
    print("  Formato não reconhecido nestes cards (corrija para 0h30, 1h, 4h00):")
    for numero, valor, titulo in invalidos:
        print("    #" + str(numero) + "  [" + str(valor) + "]  — " + titulo)
    print()
'
