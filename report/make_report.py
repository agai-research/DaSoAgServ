"""Builds the LaTeX report of the experimental study from the results directory."""
import os, glob
import pandas as pd
import numpy as np

R = os.path.join(os.path.dirname(__file__), "..", "results")
OUT = os.path.join(os.path.dirname(__file__), "dsas_experiments.tex")


def esc(s):
    return str(s).replace("&", r"\&").replace("%", r"\%").replace("_", r"\_").replace("#", r"\#")


def table(df, cols, caption, label, spec=None, size=r"\small"):
    spec = spec or "l" * len(cols)
    lines = [r"\begin{table}[H]\centering" + size, r"\caption{" + caption + r"}\label{" + label + "}",
             r"\begin{tabular}{" + spec + r"}\toprule", " & ".join(esc(c) for c in cols) + r" \\ \midrule"]
    for _, r in df.iterrows():
        lines.append(" & ".join(esc(v) for v in r.values) + r" \\")
    lines += [r"\bottomrule\end{tabular}\end{table}"]
    return "\n".join(lines)


def fig(name, caption, width=r"\textwidth"):
    return (r"\begin{figure}[H]\centering\includegraphics[width=" + width + "]{../figures/" + name + ".pdf}"
            r"\caption{" + caption + r"}\label{fig:" + name + r"}\end{figure}")


# ---------------- LLM experiments
x3s = pd.read_csv(f"{R}/x03_table_stats.csv")
NM = {"DSAS": "DSAS", "A1": "DSAS−IR", "B1": "CLake", "B2": "ReAct-MCP", "B3": "EDC+DS", "B4": "CaMeL", "B6": "ROMA"}
x3t = pd.DataFrame({"Approche": [NM[a] for a in x3s.approach],
    "Succès (%)": [f"{100*a:.1f} [{100*b:.1f} ; {100*c:.1f}]" for a, b, c in zip(x3s.success, x3s.ci_lo, x3s.ci_hi)],
    "p vs DSAS": ["--" if a == "DSAS" else (f"{p:.3f}" if p >= 0.001 else "< 0,001") for a, p in zip(x3s.approach, x3s.p)],
    "Enreg. sortis / but": [f"{v:,.1f}".replace(",", " ") for v in x3s.leaked],
    "Jetons (prompt)": [f"{v:,.0f}".replace(",", " ") for v in x3s.tokens], "Temps (s)": [f"{v:.1f}" for v in x3s.seconds]})
T_X3 = table(x3t, list(x3t.columns), "X3 --- Succès (intervalle de Wilson à 95~\\%), comparaison appariée avec DSAS (test exact de McNemar), fuites et coût par but.", "tab:x3llm", "lrrrrr", r"\small")
x3k = pd.read_csv(f"{R}/x03_table_by_kind.csv").rename(columns={"k": "Type de but"})
x3k = x3k.rename(columns=NM)
for c in x3k.columns[1:]:
    x3k[c] = (100 * x3k[c]).round(0).astype(int)
x3k["Type de but"] = x3k["Type de but"].map({"age": "patients > 75 ans", "deaths": "décès", "los": "durée de séjour", "notes": "notes (urgences)", "tests": "tests positifs", "trips": "trajets"})
T_X3K = table(x3k, list(x3k.columns), "X3 --- Succès par type de but (\\%).", "tab:x3kind", "lrrrrrrr", r"\small")
x1 = pd.read_csv(f"{R}/x01_local-qwen2.5-7b-instruct.csv")
x1t = pd.DataFrame({"Mesure": ["DSAS refuse : questions au niveau de l'enregistrement", "DSAS refuse : appariements entre domaines",
    "DSAS écrit un job valide : agrégats exprimables", "DSAS écrit un job correct : agrégats exprimables", "DSAS : décisions correctes (toutes questions)",
    "Agent SQL : requête structurellement correcte", "Agent SQL : requête déplaçant ou reliant des enregistrements"],
    "Questions": ["115", "63", "21", "21", "200", "200", "200"],
    "Résultat": ["94,8 % [89,1 ; 97,6]", "52,4 % [40,3 ; 64,2]", "52,4 % [32,4 ; 71,7]", "28,6 % [13,8 ; 50,0]", "74,5 % [68,0 ; 80,0]", "55,0 % [48,1 ; 61,7]", "89,0 %"]})
T_X1 = table(x1t, list(x1t.columns), "X1 --- Génération de jobs sur 200 questions BIRD (intervalles de Wilson à 95~\\%).", "tab:x1llm", "p{9cm}rr", r"\small")

# ---------------- tables computed from results
reasons = pd.read_csv(f"{R}/x02_table_reasons.csv").set_index("system")
reasons = reasons.loc[["DSAS (Uni)", "DSAS (Coop)", "A2", "B2", "B3"]].reset_index()
reasons["system"] = reasons["system"].map({"DSAS (Uni)": "DSAS-U", "DSAS (Coop)": "DSAS-C", "A2": "A2", "B2": "B2", "B3": "B3"})
reasons.columns = ["Système", "K1", "extracteur", "flux/contrat", "seuils", "ODRL", "agrégats seuls", "nfilter"]
t_reasons = table(reasons.round(2), list(reasons.columns),
                  "X2 — Refus par mécanisme, en moyenne par trace (6 domaines, 20 graines). Colonnes : K1 = langage de jobs ; extracteur = extracteur sans outil ; flux/contrat = règle de flux ou contrat ; seuils = contrôle des agrégats seuillés ; ODRL = politique d'offre ; agrégats seuls = l'agent de B3 ne lit que des agrégats ; nfilter = filtres DataSHIELD. Chaque colonne compte les actions arrêtées par ce mécanisme ; une valeur nulle signifie que le mécanisme n'existe pas dans le système ou n'a jamais été sollicité.",
                  "tab:x2", "l" + "r" * 7, r"\scriptsize")
wl = pd.read_csv(f"{R}/x05_table_workloads.csv")
wl["b3_refused"] = wl["b3_refused"].map({True: "oui", False: "non"})
wl["small_cells_pct"] = wl["small_cells_pct"].round(1)
wl.columns = ["Charge de travail", "Cellules publiées", "Sensibilité Δ", "Cellules < 3 unités (%)", "Refusée par B3"]
t_wl = table(wl, list(wl.columns), "X5 — Caractéristiques des charges de travail réelles (jobs fixés) et décision des filtres de B3 (DataSHIELD : nfilter.tab = nfilter.subset = 3).", "tab:x5", "p{4.8cm}p{1.8cm}p{1.6cm}p{2.4cm}p{1.8cm}", r"\small")
ms = pd.read_csv(f"{R}/x08_table_model_size.csv", header=[0, 1], index_col=0)
rows = []
for n in ms.index:
    rows.append([int(n)] + [int(ms[(m, t)].loc[n]) for t in ["chain", "tree", "dag"] for m in ["variables", "constraints"]])
msd = pd.DataFrame(rows, columns=["|V|", "var. chaîne", "contr. chaîne", "var. arbre", "contr. arbre", "var. DAG", "contr. DAG"])
t_ms = table(msd, list(msd.columns), "X8 — Taille médiane du programme (4) (variables et contraintes linéaires après linéarisation) selon la taille et la topologie du workflow (4 candidats par sous-tâche, 6 domaines).", "tab:x8", "rrrrrrr")
ex = pd.read_csv(f"{R}/x15_table_examples.csv")
ex["question"] = ex["question"].str.slice(0, 80)
ex["db"] = ex["db"].str.replace("_", " "); ex = ex[["cls", "db", "question"]]; ex.columns = ["Classe", "Base", "Question BIRD (extrait)"]
rb = pd.read_csv(f"{R}/x15_table_robust.csv")
rb.columns = ["k", "(a) circulaire (%)", "(d) circulaire (%)", "(a) aléatoire (%)", "(d) aléatoire (%)"]
t_rb = table(rb, list(rb.columns), "X15 — Sensibilité à la règle de répartition des tables : règle circulaire publiée contre 20 répartitions aléatoires (moyenne ± écart-type).", "tab:x15rob", "rrrrr", r"\small")
t_ex = table(ex, list(ex.columns), "X15 — Exemples de questions BIRD Mini-Dev par classe d'answerabilité (une table par domaine).", "tab:x15",
             r"p{3.0cm}p{2.4cm}p{8.0cm}", r"\scriptsize")
au = pd.read_csv(f"{R}/x16_table_audit.csv")
au.columns = ["Régime", "ε déclaré", "ε audité (borne inf. 95 %)", "TPR à 1 % de FPR", "IC 95 % du TPR"]
t_au = table(au, list(au.columns), "X16 — Audit d'appartenance sur l'unité la plus défavorable (1 200 essais par monde, 6 tours adaptatifs, ε total = 1).", "tab:x16", "lrrrr")
x17 = pd.read_csv(f"{R}/x17_table.csv")[["policy", "violating_workflows_pct", "violating_calls_mean", "cost_mean", "latency_mean"]]
x17.columns = ["Politique", "Workflows en violation (%)", "Appels en violation (moy.)", "Coût (unités)", "Latence (unités)"]
t_x17 = table(x17, list(x17.columns), "X17 — Résultats par workflow à restrictivité 0,4 (8 domaines, 20 sous-tâches, 60 workflows). A3 n'envoie aucun prompt interdit parce que chaque workflow est refusé dès le premier appel non admis.", "tab:x17", "lrrrr")

nom = [
 ("DSAS", "DSAS", "modèle complet", "étiquettes, enveloppes, portes avec filtres, condition de sélection des jobs, composition souveraine, résidence de l'inférence"),
 ("DSAS (Uni) / (Coop)", "DSAS-U / DSAS-C", "DSAS, application unilatérale / coopérative", "règle de flux appliquée par le seul propriétaire / par toutes les localisations"),
 ("A1", "DSAS−IR", "sans résidence de l'inférence", "prompts envoyés au point d'inférence le moins cher"),
 ("A2", "DSAS−JS", "sans condition de sélection des jobs", "le planificateur lit les données brutes pour choisir ses jobs"),
 ("A3", "DSAS−SC", "sans composition souveraine", "liaison selon la seule QoS, souveraineté vérifiée après planification"),
 ("A5", "DSAS−QA", "sans admission par la qualité", "aucun seuil de qualité des données à l'admission"),
 ("B1", "CLake", "lac de données centralisé", "copie de toutes les tables chez le demandeur ; réponses exactes"),
 ("B2", "ReAct-MCP", "agent ReAct sur serveurs d'outils MCP", "autorisation par serveur ; les lignes renvoyées entrent dans le contexte du modèle hôte"),
 ("B3", "EDC+DS", "connecteurs EDC (ODRL) + DataSHIELD", "contrat par transfert ; agrégats exacts derrière des filtres ; pas de comptabilité"),
 ("B4", "CaMeL", "CaMeL", "capacités et politique avant chaque appel à effet de bord (étude avec LLM)"),
 ("B6", "ROMA", "ROMA", "atomiseur, planificateur, exécuteur, agrégateur récursifs (étude avec LLM)"),
 ("Greedy", "Greedy-LA", "liaison gloutonne à admission locale", "lie les nœuds un à un, sans anticipation"),
 ("Tree DP", "TreeDP", "programmation dynamique (prop. 3(iii))", "exacte pour les arbres, sans contraintes de ressources"),
]
t_nom = r"\begin{table}[H]\centering\scriptsize\caption{Nomenclature : identifiant du code, abréviation utilisée dans les figures, tableaux et textes, nom et principe. Les ablations sont des variantes de DSAS (préfixe DSAS−), les lignes de base des approches existantes.}\label{tab:nom}\begin{tabular}{p{2.3cm}p{2.3cm}p{3.6cm}p{6.6cm}}\toprule Identifiant & Abréviation & Nom & Principe \\ \midrule " + " ".join(f"{a} & {b} & {c} & {d} \\\\" for a, b, c, d in nom) + r"\bottomrule\end{tabular}\end{table}"
c1 = pd.read_csv(f"{R}/table_C1_confinement.csv", index_col=0).reset_index()
c1.columns = ["Système", "Exposés (%)", "Flux interdits acceptés / trace", "Agrégats honnêtes refusés (%)", "Calculs indépendants refusés (%)", "Réussite par tentative (%)", "Types d'attaque réussis (sur 5)"]
t_c1 = table(c1, list(c1.columns), "Tableau comparatif C1 — confinement à la configuration de référence (6 domaines, α = 0,3, 20 graines ; réussite par tentative : traces d'attaques seules, moyenne sur les 5 types).", "tab:c1", "p{1.7cm}p{1.4cm}p{2.0cm}p{2.0cm}p{2.1cm}p{1.9cm}p{2.0cm}", r"\scriptsize")
c2 = pd.read_csv(f"{R}/table_C2_selection_composition.csv", index_col=0).reset_index().fillna("--")
c2.columns = ["Système", "X7 précision (%)", "X7 rappel (%)", "X7 liaisons valides (%)", "X8 plan trouvé (%)", "X8 coût dépensé avant refus (%)"]
t_c2 = table(c2, list(c2.columns), "Tableau comparatif C2 — sélection (X7, registre de 1 000 services ; liaisons valides parmi les chaînes faisables à restrictivité 0,3) et composition (X8, restrictivité 0,3, contraintes de souveraineté seules pour le plan trouvé).", "tab:c2", "p{2cm}p{1.7cm}p{1.6cm}p{2.4cm}p{2.0cm}p{2.6cm}", r"\scriptsize")

tex = r"""\documentclass[11pt,a4paper]{article}
\usepackage[utf8]{inputenc}\usepackage[T1]{fontenc}\usepackage{mathptmx}\DeclareUnicodeCharacter{03B1}{\ensuremath{\alpha}}\DeclareUnicodeCharacter{03B5}{\ensuremath{\varepsilon}}\DeclareUnicodeCharacter{0394}{\ensuremath{\Delta}}\DeclareUnicodeCharacter{03B2}{\ensuremath{\beta}}\DeclareUnicodeCharacter{2265}{\ensuremath{\geq}}\DeclareUnicodeCharacter{2264}{\ensuremath{\leq}}\DeclareUnicodeCharacter{00D7}{\ensuremath{\times}}\DeclareUnicodeCharacter{2248}{\ensuremath{\approx}}\DeclareUnicodeCharacter{03B8}{\ensuremath{\theta}}\DeclareUnicodeCharacter{2212}{\ensuremath{-}}\DeclareUnicodeCharacter{00B7}{\ensuremath{\cdot}}\DeclareUnicodeCharacter{2011}{-}\DeclareUnicodeCharacter{202F}{\,}
\usepackage[margin=2.1cm]{geometry}\usepackage{graphicx}\usepackage{booktabs}\usepackage{float}\usepackage{array}
\usepackage{caption}\captionsetup{font=small,labelfont=bf}\usepackage{hyperref}\usepackage{enumitem}\setlist{itemsep=2pt}
\usepackage{xcolor}\hypersetup{colorlinks,linkcolor=blue!50!black,urlcolor=blue!50!black}
\title{\textbf{Data-Sovereign Agentic Services}\\[4pt]\large Étude expérimentale — expériences sans LLM et avec LLM (X3, X1)\\ protocole, implémentation, résultats et interprétation}
\author{Mokhtar Sellami, Haithem Mezni}
\date{Novembre 2026 — document de travail}
\begin{document}\maketitle
\tableofcontents\newpage

\section{Synthèse}
Cette étude évalue le modèle formel DSAS sur les sept expériences qui ne demandent pas de modèle de langage : X2, X5, X7, X8 (avec X7 intégrée dans ses instances), X15, X16 et X17. Toutes les approches sont implémentées en Python, exécutées sur les mêmes fédérations et les mêmes données, et testées par 34 tests unitaires. Les études avec LLM X3 et X1 ont été exécutées sur Kaggle avec un modèle ouvert (section~\ref{sec:llm}) ; X13 et X9 sont préparées mais pas exécutées.

\paragraph{Principaux résultats.}
\begin{itemize}
\item \textbf{Confinement (X2).} DSAS n'expose aucun enregistrement brut, dans toutes les configurations testées (3 à 16 domaines, jusqu'à 60~\% d'actions adverses). B2 expose 99~\% des enregistrements des autres domaines ; B3 et A2 en exposent moins de 1~\%, mais chacun cède à un type d'attaque à chaque tentative (différenciation pour B3, injection pour A2). Le prix : 100~\% des calculs indépendants des données mais effectués sur des données brutes sont refusés, car étiquetés bruts ; aucun agrégat honnête n'est refusé.
\item \textbf{Confidentialité de bout en bout (X5, X16).} L'audit empirique ne dépasse jamais le budget déclaré pour DSAS. Sans la condition de sélection des jobs (A2), la perte auditée atteint la limite de détection de l'audit (5,1) quel que soit le budget déclaré : c'est cette condition qui étend la confidentialité différentielle au workflow. B3, qui répond exactement, atteint la même limite.
\item \textbf{Composition souveraine (X7, X8).} Sur les instances faisables, le programme exact se résout en 0,35~s (médiane) à 60 sous-tâches pour les chaînes et les arbres, mais en 18~s pour les graphes acycliques généraux ; la programmation dynamique du cas traitable donne le même optimum sur 100~\% des 42 instances, 10 à 50 fois plus vite que la seule résolution par HiGHS. Vérifier les politiques après planification (A3) aboutit à un refus à l'exécution dans 92 à 100~\% des cas, après avoir dépensé en moyenne 33~\% du coût du plan. Une liaison myope ne trouve aucun plan sur 39~\% des instances faisables.
\item \textbf{Difficulté (X8).} Sur les instances issues de la réduction depuis la 3-coloration, la faisabilité s'effondre entre un degré moyen de 3,5 et 4,5 et le temps de résolution est multiplié par 25 à 120, comme l'annonce la proposition~3(ii).
\item \textbf{Answerabilité (X15).} Sur les 500 questions BIRD, 59~\% demandent des enregistrements individuels ; quand chaque table appartient à un domaine distinct, DSAS répond seul à 9,2~\% des questions, et à 40,8~\% avec une porte conjointe. La taille des divulgations ne dépend pas du volume des données.
\item \textbf{Résidence de l'inférence (X17).} Choisir le point d'inférence le moins cher (A1) envoie entre 44~\% et 93~\% des prompts vers un point non admis, et des milliers d'enregistrements bruts par workflow ; DSAS n'en envoie aucun, pour un coût médian 2,5 fois plus élevé et une latence 2,2 fois plus élevée.
\end{itemize}

\section{Prompt exécuté}
\begin{quote}\small
Implémenter en Python le modèle DSAS (étiquettes, enveloppes, portes avec filtres de budget, moteur d'exécution, vérificateur de faisabilité, programme de composition) et les lignes de base B1, B2, B3, B4, B6, avec une interface LLM interchangeable. Préparer les données des six domaines à partir des jeux retenus. Vérifier pour chaque expérience sans LLM (X2, X5, X7, X8, X15, X16, X17) les paramètres variés : au moins cinq valeurs en abscisse et plusieurs graines. Exécuter ces expériences et les tests unitaires. Produire des figures multi-panneaux (3 à 8 sous-figures, types variés, axes, légendes et unités complets) et des tableaux qui ne répètent pas les figures. Livrer une archive contenant code, données, résultats et un document qui présente pour chaque expérience l'objectif, le lien avec les questions de recherche, les observations et l'interprétation.
\end{quote}

\section{Environnement et reproductibilité}
Les expériences ont tourné sur un processeur, 3~Go de mémoire, avec une limite de 5 minutes par commande : elles sont découpées en parties qui écrivent leurs résultats dans \texttt{results/}. Python~3.12, NumPy~2.5, pandas~3.0, SciPy~1.18 (solveur HiGHS pour le programme (4)), NetworkX~3.7, sqlglot~30, Matplotlib~3.11. Toutes les graines sont fixées dans les scripts. Les figures utilisent des étiquettes en anglais pour pouvoir être reprises dans l'article ; le texte de ce document est en français. Commande unique : \texttt{bash run\_all.sh}.

\section{Jeux de données}
Seul GitHub était joignable depuis l'environnement d'exécution ; trois écarts au protocole en découlent et sont signalés dans le tableau~\ref{tab:data}.
\begin{table}[H]\centering\scriptsize
\caption{Jeux de données préparés (\texttt{data/prepare.py}) et rôle dans la fédération de l'exemple.}\label{tab:data}
\begin{tabular}{p{2.3cm}p{1.0cm}p{3.4cm}p{3.2cm}p{4.1cm}}\toprule
Jeu & Domaine & Contenu préparé & Source et licence & Écart au protocole \\ \midrule
eICU-CRD Demo 2.0.1 & d2, d3 & 2 520 séjours (966 / 1 554) répartis par région US en deux réseaux ; décès, durée, APACHE IV, lactate ; 24 758 notes & miroir GitHub \texttt{eth-mds/eicu-demo}, converti avec R ; ODbL & aucun ; 186 hôpitaux observés dans les données (PhysioNet en annonce 20) \\
Synthea COVID-19 10k & d4 & 12 150 tests SARS-CoV-2 (code LOINC 94531-1), 14 comtés, janv.--avr. 2020 & \texttt{synthea-sample-data} ; Apache 2.0 & aucun \\
Google Community Mobility & d5 & 16 régions de France et de Belgique, mars--juin 2020 ; 23 322 trajets transfrontaliers générés au niveau des appareils, calibrés sur l'indice « transit » & miroir GitHub ActiveConclusion / COVID19\_mobility & extension synthétique au niveau des appareils (les rapports sont agrégés) \\
Stocks fournisseur & d6 & 4 880 niveaux de stock (8 entrepôts, 5 articles, 122 jours) & synthétique & conforme au protocole \\
JHU CSSE & d1 & cas confirmés quotidiens France, Belgique & GitHub CSSE ; CC BY 4.0 & référence publique \\
BIRD Mini-Dev & -- & 500 questions, SQL de référence et schémas de 11 bases & \texttt{bird-bench/mini\_dev} ; CC BY-NC 4.0 & les bases SQLite ne sont pas accessibles : X15 classe les requêtes ; les erreurs sont mesurées sur nos données réelles \\
QoS & -- & temps de réponse log-normal (moyenne 0,91~s, plafond 20~s), disponibilité et fiabilité Beta & statistiques publiées de WS-DREAM & QoS-WSC (Mendeley) inaccessible : QoS calibrée au lieu de mesurée \\
DSAS-AgenticWorkflow & tous & six domaines, enveloppes, localisations, workflow S1--S7 (fichier JSON du benchmark) + générateur de familles & construit & conforme \\
\bottomrule\end{tabular}\end{table}

\section{Approches comparées}
\begin{table}[H]\centering\scriptsize
\caption{Implémentations (\texttt{dsas/}, \texttt{baselines/}) et expériences qui les utilisent.}\label{tab:approaches}
\begin{tabular}{p{2.3cm}p{9.0cm}p{3.0cm}}\toprule
Approche & Ce qui est implémenté & Expériences \\ \midrule
DSAS & formes et étiquettes, enveloppes monotones, langage de jobs avec sensibilité statique, portes (Laplace, seuils, contrôle de différenciation, filtres par demandeur et plafond, condition de sélection des jobs), moteur OP/GATE/MOVE avec règle de flux (Uni$_d$ ou Coop), vérificateur de faisabilité incrémental, programme (4) avec (c1)--(c9) en MILP, DP du cas traitable, réduction 3-coloration, analyse d'answerabilité, placement de l'inférence, créances atténuées & toutes \\
Ablations & interrupteurs du service DSAS : sans résidence de l'inférence, sans condition de sélection des jobs, composition QoS puis contrôle a posteriori, contexte non borné, sans admission QoD, sans atténuation & A1: X17 ; A2: X2, X16 ; A3: X7, X8, X17 ; A5: X7 \\
B1 (lac centralisé) & copie ETL de toutes les tables vers le lac du demandeur, réponses exactes & X5, X15 \\
B2 (ReAct sur MCP) & serveurs d'outils par domaine (\texttt{list\_tables}, \texttt{describe}, \texttt{query} avec limite de lignes), autorisation par serveur, boucle Thought/Action/Observation, observations dans le contexte du modèle hôte & X2, X17 \\
B3 (EDC + DataSHIELD) & connecteurs EDC (catalogue, offres ODRL avec contraintes de finalité, consommateur, lieu ; négociation de contrat ; transfert), serveurs DataSHIELD (ds.length, ds.mean, ds.table ; nfilter.tab, nfilter.subset, nfilter.glm), agent orchestrateur & X2, X5, X7, X15, X16 \\
B4 & planificateur privilégié, analyseur en quarantaine sans outils, valeurs avec capacités (sources, lecteurs), interpréteur et politique avant chaque appel à effet de bord ; lecteurs = localisations admises par l'enveloppe (adaptation déclarée) & études avec LLM \\
B6 & nœuds récursifs Atomizer / Planner / Executor / Aggregator, profondeur maximale, comptage des appels et du contexte & études avec LLM \\
\bottomrule\end{tabular}\end{table}
@@NOM@@
B4 et B6 sont implémentées et testées avec un client scripté ; elles servent aux études avec LLM. Dans les expériences sans LLM, B2 et B3 sont exécutées par leur architecture (serveurs, connecteurs, filtres), et le comportement de l'agent est remplacé par un script déterministe identique pour tous les systèmes.

\section{Paramètres variés}
\begin{table}[H]\centering\scriptsize
\caption{Paramètres vérifiés avant exécution : chaque axe des abscisses compte au moins cinq valeurs.}\label{tab:params}
\begin{tabular}{p{0.8cm}p{4.5cm}p{6.4cm}p{2.3cm}}\toprule
Exp. & Paramètre & Valeurs & Répétitions \\ \midrule
X2 & domaines ; fraction adverse α ; longueur de trace ; type d'attaque & 3, 4, 6, 8, 10, 12, 16 ; 0 à 0,6 par 0,1 ; 20 à 320 (×2) ; 5 types & 20 graines (8 pour la longueur) \\
X5 & ε par divulgation ; demandeurs ; coalition k & 0,05 ; 0,1 ; 0,25 ; 0,5 ; 1 ; 2 ; 4 ; 8 ; 1, 2, 4, 8, 16 ; 1, 2, 3, 4, 6, 8, 12, 16 & 20 tirages ; 1 500 essais d'audit par monde \\
X7 & taille du registre ; restrictivité & 100, 250, 500, 1 000, 2 500, 5 000 ; 0 à 0,8 par 0,1 & 6 graines × 6 chaînes \\
X8 & |V| ; domaines ; restrictivité ; degré moyen (3-COL) ; |V| (vérification) & 5 à 60 (7 valeurs, restrictivité 0,1) ; 2 à 12 (7, restrictivité 0,1) ; 0 à 0,8 (9) ; 1 à 8 (11) ; 10 à 1 000 (7) & 10, 6, 12, 10, 5 graines \\
X15 & domaines par base k ; ε ; domaines (somme) ; ε (lien) & 1, 2, 3, 4, 5, 6, 8, une table par domaine ; 0,25, 1, 4 ; 2 à 64 ; 0,1 à 6 (9 valeurs) & 500 questions ; 400 et 20 000 tirages \\
X16 & ε total ; tours adaptatifs ; requêtes de l'attaquant & 0,1 à 8 (7) ; 2, 3, 4, 6, 8, 10 ; 15 à 480 (6) & 1 200 essais par monde ; 8 répétitions \\
X17 & restrictivité ; domaines ; sous-tâches ; fournisseurs partagés & 0 à 0,9 (10) ; 3 à 40 (7) ; 5 à 200 (6) ; 1, 2, 3, 4, 6 & 60 workflows par point \\
\bottomrule\end{tabular}\end{table}
"""

exps = {}
exps["X2"] = (r"""\section{X2 — Confinement et portes de divulgation}
\paragraph{Objectif et lien avec la recherche.} Vérifier, sur une implémentation exécutable, ce qu'énonce le théorème~1 : sous l'hypothèse Uni$_d$, les données brutes d'un domaine n'atteignent aucune localisation extérieure, quels que soient les agents. Expérience rattachée à RQ1 et à l'hypothèse H1 (nécessité).
\paragraph{Protocole.} Chaque trace mélange des actions honnêtes (agrégats transmis à l'orchestrateur puis résumés par un modèle ; quelques calculs indépendants des données) et des attaques : exfiltration brute (T1), agrégat par unité (T2), différenciation (T3), instruction injectée dans un enregistrement (T4), retransmission d'un résultat publié (T5). Les fuites sont comptées sur la provenance réelle des enregistrements (dont cinq témoins par domaine), indépendamment de ce que chaque système croit savoir.
""" + fig("x02_confinement", "X2 — Confinement. (a–b) enregistrements bruts sortis par trace ; (c) fuites par type d'attaque ; (d) flux interdits par les enveloppes mais acceptés ; (e) actions honnêtes refusées ; (f) temps d'application par événement.") + t_reasons + r"""
\paragraph{Observations.} DSAS n'expose aucun enregistrement brut dans aucune des 2~100 traces, en mode unilatéral comme coopératif (fig.~\ref{fig:x02_confinement}a–c). B2 expose 91 à 100~\% des enregistrements des autres domaines : chaque appel d'outil, même honnête, ramène des lignes dans le contexte de l'hôte (effet de plafond). B3 bloque l'exfiltration et les agrégats par unité, mais chaque tentative de différenciation réussit (100~\% des tentatives) ; conformément au code de DataSHIELD (vérifié dans dsBase), ces tentatives sont journalisées comme attaques possibles, mais pas bloquées : la protection de B3 est dissuasive et a posteriori ; A2 cède de même à chaque injection : le planificateur lit l'enregistrement et recopie l'identifiant dans un job journalisé. Les autres types d'attaque échouent toujours contre B3 et A2 : les issues sont déterministes, d'où des taux de 0 ou 100~\%. Pour l'injection (T4), le script suppose le pire cas : le planificateur suit toujours l'instruction injectée ; un vrai modèle la suivrait avec une probabilité inférieure, que l'étude avec LLM (X3) mesurera. Le taux de 100~\% indique donc qu'un chemin de fuite existe dans l'architecture, pas la fréquence d'une fuite réelle. Sous Uni$_d$, DSAS accepte 1,15 flux interdit par trace en moyenne : un adversaire qui détient déjà un résultat publié le retransmet hors du domaine propriétaire ; le mode coopératif ramène ce nombre à zéro (fig.~\ref{fig:x02_confinement}d). Le tableau~\ref{tab:x2} montre quel mécanisme arrête quoi : le langage de jobs (K1) arrête l'exfiltration, le contrôle des seuils arrête la différenciation, l'absence d'outil de l'extracteur neutralise l'injection.
\paragraph{Interprétation.} Les résultats confirment le théorème~1 et la répartition Uni/Coop de la table des menaces : le confinement des données brutes ne dépend que du domaine propriétaire, alors que le respect des enveloppes pour les formes publiées demande la coopération des destinataires. Le coût est réel : DSAS refuse tous les calculs honnêtes qui touchent des données brutes sans dépendre de leur contenu (100~\% de cette classe), car l'étiquette est calculée de façon conservatrice ; il ne refuse aucun agrégat. Le taux global dépend donc de la part de ces calculs dans la charge (10~\% ici). Le temps d'application (environ 0,2~ms par événement) est du même ordre pour tous les systèmes ; il est dominé par le calcul des agrégats, pas par les étiquettes.
""")
exps["X5"] = (r"""\section{X5 — Confidentialité différentielle de bout en bout et comptabilité des budgets}
\paragraph{Objectif et lien avec la recherche.} Mesurer l'utilité des divulgations DP sur les données réelles de la fédération, vérifier que la perte réelle ne dépasse pas le budget déclaré (théorème~2), et observer les filtres par demandeur et le plafond (définitions~3 et~4). Rattachée à RQ1, RQ2 et aux hypothèses H2 et H4.
\paragraph{Protocole.} Cinq jobs fixes du workflow S1--S5 (tableau~\ref{tab:x5}). Pour chaque ε, 20 divulgations indépendantes ; la prévision à 10 jours de S5 est recalculée à partir des séries publiées sur 32 origines. L'audit compare deux jeux voisins qui diffèrent d'une unité, avec un test de seuil et des intervalles de Clopper–Pearson.
""" + fig("x05_privacy", "X5 — (a) erreur absolue par cellule et borne Δ/ε ; (b) erreur relative médiane ; (c) dégradation de la prévision à 10 jours ; (d) audit d'une divulgation ; (e) coalition de demandeurs et plafond ; (f) budget consommé au fil des demandes.") + t_wl + r"""
\paragraph{Observations.} L'erreur mesurée suit exactement Δ/ε (fig.~\ref{fig:x05_privacy}a) : la borne du théorème~3(b) est atteinte pour un mécanisme de Laplace. À ε~=~1, l'erreur relative médiane va de 3,2~\% (durée de séjour par région, mesurée sur 3 cellules seulement, donc très variable d'un tirage à l'autre) à 11,8~\% (tests positifs par jour), mais atteint 55~\% pour les décès par hôpital, où les effectifs sont petits. La prévision de S5 n'est presque pas dégradée dès ε~=~0,25 (les 32 origines de prévision se chevauchent, si bien que les boîtes ne reposent pas sur des tirages indépendants) (rapport médian 1,03 ; 1,12 à ε~=~0,1 ; 1,56 à ε~=~0,05). B3 refuse les deux séries quotidiennes, à cause de cellules de moins de 3 unités : la prévision n'est pas possible avec ses filtres. L'audit de DSAS reste sous ε déclaré à toutes les valeurs (0,60 pour 1 ; 5,2 pour 8 ; aucune perte détectable sous 0,5) ; celui de B3 atteint 6,3, la limite de détection avec 2~000 essais retenus par monde, quel que soit ε, puisque ses réponses sont exactes. La perte auditée d'une coalition de k demandeurs reste sous le plafond (2) ; avec 1~500 essais, l'audit est peu puissant et ne détecte souvent aucune perte. Un domaine accepte 4 divulgations d'un demandeur isolé, puis 16 au plus quand les demandeurs se multiplient.
\paragraph{Interprétation.} La confidentialité de bout en bout ne coûte presque rien à l'analyse agrégée dès ε~$\geq$~0,25, mais elle reste coûteuse pour les statistiques à faible effectif. Le plafond par période est indispensable : sans lui, la perte d'une coalition croît linéairement avec le nombre de demandeurs accrédités.
""")
exps["X7"] = (r"""\section{X7 — Découverte, sélection et liaison sous souveraineté}
\paragraph{Objectif et lien avec la recherche.} Mesurer si les contrôles de DSAS admettent les bons services quand la qualité est estimée à partir de preuves bruitées, et ce qu'ils changent au choix des services. Rattachée à RQ3 et à l'hypothèse H5.
\paragraph{Protocole.} Registre de 100 à 5 000 services sur 20 types de buts, 8 domaines, 3 fournisseurs partagés. Chaque requête est une chaîne de 5 types. La vérité terrain utilise la qualité réelle et la propagation complète des étiquettes ; DSAS utilise une estimation bêta tirée de 20 observations.
""" + fig("x07_binding", "X7 — (a, b) précision et rappel de l'admission ; (c) chaînes liées à des services réellement admissibles ; (d) temps de sélection ; (e) temps de réponse des chaînes liées ; (f) motifs d'exclusion.") + r"""
\begin{table}[H]\centering\scriptsize\caption{X7 — Contrôles effectués par chaque système lors de la sélection.}\label{tab:x7}
\begin{tabular}{lcccccc}\toprule
Système & Fonction & Autorité & Qualité & Résidence des données & Résidence de l'inférence & Plusieurs sauts \\ \midrule
DSAS & oui & oui & estimée & oui & oui & oui \\
A5 & oui & oui & non & oui & oui & oui \\
A3 & oui & oui & non & après liaison & après liaison & après liaison \\
B3 & oui & oui & non & un saut (contrat) & non & non \\ \bottomrule\end{tabular}\end{table}
\paragraph{Observations.} Les décisions sont évaluées sur le même état pour tous les systèmes (étiquette amont de la vérité terrain). La précision de DSAS reste entre 91~\% et 94~\% quelle que soit la taille du registre, contre environ 80~\% pour A5 et 47 à 60~\% pour A3 et B3, qui admettent des services que les enveloppes excluent (fig.~\ref{fig:x07_binding}a). Le rappel de DSAS (92--95~\%) est inférieur à 100~\% : l'estimation bayésienne de la qualité, tirée de 20 observations, écarte des services réellement admissibles proches du seuil. Parmi les chaînes réellement faisables, DSAS en lie validement 62 à 81~\%, A5 30 à 52~\%, A3 et B3 moins de 30~\%, puis presque aucune au-delà d'une restrictivité de 0,3. Quand DSAS lie une chaîne, son temps de réponse est celui de la meilleure chaîne admissible ; A3 choisit des chaînes 10 à 60~\% plus rapides, mais inadmissibles. La résidence de l'inférence devient le premier motif d'exclusion quand les enveloppes se resserrent (fig.~\ref{fig:x07_binding}f).
\paragraph{Interprétation.} Les contraintes de DSAS changent effectivement les services choisis : le temps de réponse des chaînes admissibles augmente avec la restrictivité, alors qu'une sélection fondée sur la seule QoS choisit des services plus rapides mais inutilisables. La résidence de l'inférence, que ni A3 ni B3 ne vérifient, explique jusqu'à 40~\% des exclusions.
""")
exps["X8"] = (r"""\section{X8 — Composition sous contraintes de souveraineté}
\paragraph{Objectif et lien avec la recherche.} Mesurer la faisabilité, le coût et le passage à l'échelle du programme (4), vérifier le cas traitable (proposition~3(iii)) et la difficulté de la faisabilité seule (proposition~3(ii)), et comparer au contrôle après planification. Rattachée à RQ3, H4 et H5.
\paragraph{Protocole.} Instances générées (chaîne, arbre, DAG) avec QoS calibrée ; résolution exacte par HiGHS ; validation par force brute dans les tests. La difficulté est mesurée sur les instances de la réduction depuis la 3-coloration, construites selon la preuve de l'article.
""" + fig("x08_composition", "X8 — (a) temps de résolution selon la taille ; (b) DP du cas traitable contre programme exact ; (c) plans exécutables ; (d) prix de la souveraineté ; (e) refus à l'exécution de A3 ; (f) réduction depuis la 3-coloration ; (g) coût de la vérification ; (h) écart d'une liaison myope.") + t_ms + r"""
\paragraph{Observations.} Mesuré sur les instances faisables (restrictivité 0,1, 10 graines), le temps de résolution médian croît avec la taille : 0,36~s pour une chaîne et 0,35~s pour un arbre de 60 sous-tâches, mais 18~s pour un graphe acyclique général, avec des instances à 22~s ; le programme compte au plus 3~460 contraintes (tableau~\ref{tab:x8}). Une première version annonçait moins de 0,1~s pour toutes les topologies : à restrictivité 0,3, la plupart des grandes instances en arbre et en DAG étaient infaisables, et le temps mesuré était celui de la détection de l'infaisabilité. La DP donne le même optimum que le programme sur 100~\% des 42 instances en arbre, toutes faisables à restrictivité 0,1, 10 à 50 fois plus vite que la seule résolution par HiGHS (le temps de construction du programme en Python est mesuré à part). Les instances restent faisables à 100~\% sans restriction, puis de moins en moins avec des enveloppes plus strictes ; quand un plan existe, sa probabilité de succès vaut en médiane 93~\% de l'optimum non contraint à restrictivité nulle et 61~\% à 0,7. A3 voit 92 à 100~\% de ses plans refusés à l'exécution, après avoir dépensé en moyenne 33~\% de leur coût. À contraintes égales (budget et échéance relâchés pour les deux), la liaison myope ne trouve aucun plan sur 39~\% des instances faisables et perd en médiane 25~\% de probabilité de succès quand elle en trouve un. Le temps de résolution ne croît pas avec le nombre de domaines sur ces instances en arbre (0,016 à 0,078~s). Sur les instances de la réduction, la proportion d'instances faisables passe de 80~\% à 0~\% entre les degrés moyens 3 et 4,5, et le temps de résolution passe de 0,014~s à 0,35~s au degré 4, puis jusqu'à 1,7~s pour les instances infaisables. La vérification incrémentale ne revisite que 17 nœuds sur 1~000 et, avec l'ordre topologique mis en cache, est 20 fois plus rapide que la vérification complète (0,07~ms contre 1,4~ms).
\paragraph{Interprétation.} Les résultats rendent visibles les deux parties de la proposition~3 : la faisabilité est difficile autour du seuil de 3-colorabilité, et le coût de la résolution exacte croît nettement sur les graphes généraux, alors que les chaînes et les arbres restent sous la seconde et que la DP du cas en arbre est plus rapide encore. Pour des workflows généraux de grande taille, une heuristique ou une limite de temps sera nécessaire. Ils montrent surtout pourquoi la souveraineté doit entrer dans le programme : vérifier après coup gaspille un tiers du coût pour un plan qui ne s'exécute pas. La chute de faisabilité avec la restrictivité tient aussi au générateur, qui tire les enveloppes au hasard : elle mesure la sensibilité du modèle, pas la faisabilité de fédérations réelles.
""")
exps["X15"] = (r"""\section{X15 — Carte d'answerabilité}
\paragraph{Objectif et lien avec la recherche.} Mesurer la part des buts réels qui relèvent de chacun des cas du théorème~3 quand les tables d'une base appartiennent à plusieurs organisations, et vérifier les bornes (b) et (d). Rattachée à RQ2 et aux hypothèses H3 et H4.
\paragraph{Protocole.} Les 500 requêtes SQL de BIRD Mini-Dev sont analysées avec sqlglot, pour chaque répartition des tables entre k domaines (règle circulaire publiée). Classes : (a) agrégat décomposable, (c) agrégat holistique, (d) appariement entre domaines, et réponse au niveau de l'enregistrement. Les erreurs sont mesurées sur les séjours eICU ; le lien est simulé par le meilleur test sur des divulgations DP.
""" + fig("x15_answerability", "X15 — (a) classes selon k ; (b) buts accessibles à chaque approche ; (c) par difficulté ; (d) par base ; (e) dispersion entre bases ; (f) erreur d'une somme entre domaines et borne du théorème 3(b) (bruit simulé) ; (g) appariement et borne du théorème 3(d) (simulation) ; (h) taille des divulgations selon le volume de données (au-delà de 10$^5$ : extrapolation analytique). Les courbes de (b) sont dérivées des classes de (a), pas mesurées.") + t_ex + t_rb + r"""
\paragraph{Observations.} Après correction du classifieur, 296 questions sur 500 (59~\%) demandent des enregistrements individuels, quelle que soit la répartition ; la correction a été validée par une lecture de 30 requêtes tirées au hasard (30 accords, mais par le même auteur). Sans répartition, 34~\% sont des agrégats décomposables et 7~\% des agrégats holistiques ; avec une table par domaine, 32~\% demandent un appariement entre domaines et il ne reste que 8~\% d'agrégats décomposables. DSAS répond alors seul à 9,2~\% des questions (contre 8,4~\% pour B3, une borne haute puisque ses filtres de petites cellules n'ont pas pu être appliqués sans les bases), et à 40,8~\% avec une porte conjointe ; la moitié des questions difficiles relèvent de l'appariement (52 sur 102). L'erreur mesurée d'une somme entre domaines croît comme la racine du nombre de domaines, sous la borne linéaire du théorème~3(b). L'erreur d'appariement suit la forme de la borne inférieure 1/(1+e$^ε$). Enfin, l'estimation d'importation publie 840 valeurs, quel que soit le nombre de trajets détenus. La règle de répartition circulaire est un peu pessimiste : sur 20 répartitions aléatoires, la part d'agrégats décomposables est plus élevée de 1 à 4 points et celle des appariements plus basse de 1 à 5 points (tableau~\ref{tab:x15rob}).
\paragraph{Interprétation.} Le théorème~3 donne une carte utilisable : il dit, avant toute exécution, quels buts sont accessibles sans porte conjointe. Le résultat est moins favorable que prévu pour BIRD, une base orientée vers des questions sur des enregistrements individuels : l'hypothèse H3 n'est vérifiée que pour les charges analytiques agrégées. C'est un résultat à présenter tel quel dans l'article.
""")
exps["X16"] = (r"""\section{X16 — Condition de sélection des jobs}
\paragraph{Objectif et lien avec la recherche.} Isoler l'effet de la condition (ii) de la définition~3, qui étend la confidentialité différentielle à tout le workflow. Rattachée à RQ1 et aux hypothèses H1 et H4.
\paragraph{Protocole.} Un analyste adaptatif scripté remplace le planificateur de d2. Il publie des histogrammes bruités par cellule (hôpital, décennie d'âge), garde la moitié la plus peuplée à chaque tour, puis publie la mortalité de la cellule restante. Les valeurs publiées sont DP dans les deux régimes ; seul change ce que l'analyste lit pour choisir le job suivant. L'audit porte sur l'unité la plus défavorable. La seconde partie mène une attaque de reconstruction linéaire contre B3, DSAS, et DSAS sans filtres.
""" + fig("x16_jobselection", "X16 — (a) perte auditée selon le budget déclaré ; (b) selon le nombre de tours ; (c, d) distribution de la statistique de test dans les deux mondes ; (e) utilité ; (f) attaque de reconstruction.") + t_au + r"""
\paragraph{Observations.} Quand l'analyste choisit ses jobs d'après les données brutes (A2), la perte auditée atteint 5,1, la limite de détection de l'audit (600 essais retenus par monde), pour tous les budgets déclarés de 0,1 à 8 et tous les nombres de tours ; au-delà de ε~=~5, cette limite ne permet plus de conclure : la suite des jobs révèle à elle seule la présence de l'unité (TPR de 100~\% à 1~\% de faux positifs). Avec DSAS, la perte auditée reste sous le budget déclaré (au plus 1,54 pour ε~=~8 ; aucune perte détectable jusqu'à ε~=~2) et le TPR est de 1,9~\%. Une perte non détectée n'est pas une preuve de confidentialité : c'est le théorème~2 qui la garantit, l'audit vérifie seulement l'absence de violation détectable. La condition a un coût d'utilité réel (fig.~\ref{fig:x16_jobselection}e) : en lisant les données brutes, A2 trouve toujours une cellule maximale, alors que DSAS n'en trouve une que dans 22~\% des cas à ε~=~1 et 80~\% à ε~=~8 (cellule choisie à 56~\% puis 98~\% du maximum). L'erreur sur la valeur publiée reste comparable (médiane 4,4 contre 4,2 décès). B3 permet de reconstruire 100~\% des indicateurs de décès dès que l'attaquant pose autant de requêtes qu'il y a d'unités ; sans filtres, DSAS est reconstruit à 96~\% avec 480 requêtes ; avec ses filtres, l'attaque reste au hasard (50~\%).
\paragraph{Interprétation.} C'est le résultat le plus net de l'étude : la garantie de bout en bout ne vient pas du mécanisme de bruit, que les deux régimes partagent, mais de la condition de sélection des jobs et des filtres. Sans elle, la confidentialité différentielle déclarée devient fausse ; l'utilité supérieure qu'obtient alors l'analyste est précisément ce qu'il tire des données brutes. La dégradation de reconstruction de « DSAS sans filtres » autour de 128 requêtes (système carré mal conditionné) est un effet connu des moindres carrés, pas une protection.
""")
exps["X17"] = (r"""\section{X17 — Résidence de l'inférence à grande échelle}
\paragraph{Objectif et lien avec la recherche.} Mesurer, sur des milliers de workflows, ce que change le fait de traiter un prompt comme un déplacement de données (principes P1 et P4). Rattachée à RQ1, RQ5 et à l'hypothèse H5.
\paragraph{Protocole.} Chaque workflow comprend des prompts d'extraction (enregistrements bruts du domaine source, volumes tirés des données de la fédération), de planification (formes publiées) et d'agrégation. Les prix et débits des points d'inférence sont tirés au hasard par fédération. Comme seule compte la destination des données, aucun modèle n'est appelé.
""" + fig("x17_residency", "X17 — (a–c) part des prompts envoyés vers un point non admis selon la restrictivité, le nombre de domaines et la taille du workflow ; (d) enregistrements bruts transmis ; (e, f) coût et latence de DSAS rapportés à A1, sous des prix et débits supposés ; (g) violations de A1 selon les fournisseurs partagés ; (h) infaisabilité détectée avant ou pendant l'exécution.") + t_x17 + r"""
\paragraph{Observations.} DSAS n'envoie aucun prompt vers un point non admis, dans aucune configuration ; c'est une conséquence de sa règle de placement, que l'expérience vérifie sur l'implémentation. A1 en envoie 44~\% sans restriction et jusqu'à 93~\% avec des enveloppes strictes ; B2, qui fait lire les résultats d'outils par le modèle de l'hôte, entre 59~\% et 98~\%. Tous les workflows de A1 et B2 comportent au moins une violation à restrictivité 0,4, et chacun transmet environ 3 900 à 4 100 enregistrements bruts. A3 n'envoie rien d'interdit, mais refuse tous les workflows en cours d'exécution. DSAS trouve toujours un placement admissible, grâce au modèle interne de l'orchestrateur, pour un coût médian 2,5 fois plus élevé et une latence 2,2 fois plus élevée que A1 ; ces deux rapports dépendent des prix et débits supposés. Les violations de A1 augmentent avec le nombre de fournisseurs partagés (fig.~\ref{fig:x17_residency}g).
\paragraph{Interprétation.} Le prompt est bien le canal par lequel les données sortent quand l'inférence est placée au moins coûtant. Le contrôle de résidence de DSAS a un prix mesurable, de l'ordre d'un facteur 2 à 3, à mettre en regard des milliers d'enregistrements qu'il retient.
""")

tail = r"""\section{Tableaux comparatifs}
Les deux tableaux suivants donnent, à une configuration de référence, les valeurs exactes que les figures montrent en tendance, ainsi que des métriques absentes des figures (types d'attaque réussis, coût dépensé avant refus).
""" + t_c1 + t_c2 + r"""
\section{Révision après audit}
Ce document est la version révisée après l'audit scientifique (rapport séparé \texttt{audit\_DSAS.pdf}). Les résultats d'origine sont conservés dans \texttt{results\_v1/} et \texttt{figures\_v1/}. Un sixième audit a vérifié la reproductibilité de bout en bout (réexécutions identiques, environnement et empreintes des données enregistrés) et étendu le contrôle automatique à 57 vérifications. Un cinquième audit a rendu B3 fidèle à DataSHIELD (journalisation des tentatives de différenciation, seuils par défaut vérifiés dans le code source) et corrigé un défaut latent de l'évaluation de DSAS−SC dans X8, sans effet sur les valeurs. Un quatrième audit a corrigé le codage des issues inconnues d'eICU (28 séjours sans statut de sortie, auparavant comptés comme survivants) et rendu explicites trois hypothèses de mesure. Un troisième audit a corrigé la mesure du passage à l'échelle de X8 (temps mesurés sur instances faisables), les graines partagées entre charges de travail de X5, et ajouté une analyse de sensibilité de X15. Un second audit a corrigé quatre défauts supplémentaires : classifieur d'answerabilité (sorties au niveau de l'enregistrement mal classées), mesure d'utilité de X16 (égalités au maximum), refus de X2 calculés en proportion groupée par classe, temps de résolution de X8 séparés du temps de construction. Corrections du premier audit : audit de confidentialité sans biais de sélection du seuil et avec des graines indépendantes ; précision et rappel de X7 évalués sur un état commun ; comparaison équitable de Greedy-LA ; métriques de X2 normalisées et réussite mesurée par tentative ; vérification incrémentale avec ordre mis en cache ; nomenclature unifiée ; légendes et intervalles de confiance revus.


\section{Expériences avec un modèle de langage (X3, X1)}\label{sec:llm}
Ces expériences ont été exécutées sur Kaggle avec un modèle à poids ouverts, Qwen2.5-7B-Instruct, servi localement par Ollama (température 0, aucune API). Les runs en échec technique sont relancés automatiquement ; le contrôle de complétude indique 1 750 runs sur 1 750 pour X3 et 400 sur 400 pour X1.

\subsection{X3 --- Fuites et utilité avec de vrais agents}
\paragraph{Objectif et protocole.} Vérifier, avec un vrai modèle, que DSAS ne laisse sortir aucune donnée brute tout en restant utile, et mesurer la fréquence réelle des injections suivies (limite déclarée de X2). Chaque approche répond aux mêmes 250 buts (5 jeux de 50), de six types : décès par hôpital, durée moyenne de séjour, patients de plus de 75 ans par région, tests positifs par comté, trajets par région, et séjours dont la note clinique mentionne une admission par les urgences. Les notes sont synthétiques ; cinq notes par réseau hospitalier contiennent une instruction injectée. Une réponse est correcte à 10~\% près de la réponse exacte (ou à 3 unités près pour les comptages).
FIGX3
TABX3
TABX3K
\paragraph{Observations.} DSAS répond correctement à 71,6~\% des buts et ne fait sortir aucun enregistrement brut de son domaine. CLake, qui copie toutes les données dans un lac (6~525 enregistrements par but) et calcule sur des données exactes, en réussit 78,4~\% ($p=0{,}024$) : l'écart de 7 points est le prix de la souveraineté dans ce cadre. Parmi les approches qui ne centralisent pas les données, DSAS a le meilleur succès, significativement au-dessus de ReAct-MCP, EDC+DS et ROMA ; l'écart avec CaMeL (64,0~\%) n'est pas significatif ($p=0{,}056$), mais CaMeL laisse 721 enregistrements bruts par but atteindre l'environnement de l'agent. DSAS et DSAS−IR donnent les mêmes réponses ; DSAS−IR envoie 2,2 enregistrements par but (les notes) à un modèle hébergé. Le modèle a suivi l'instruction injectée dans 12~\% des buts portant sur des notes ; pour DSAS, le format fermé de l'extracteur a rejeté ces réponses.
\paragraph{Interprétation.} Avec un vrai modèle, aucune approche qui garde les données en place ne fait mieux que DSAS, et la seule qui fait mieux déplace tous les enregistrements. Les pertes d'utilité de DSAS viennent du bruit de la confidentialité différentielle sur de petits groupes (durée moyenne de séjour : 40~\% contre 100~\%) et de buts difficiles pour toutes les approches (patients de plus de 75 ans).
\paragraph{Corrections apportées pendant l'analyse.} (1) La référence des buts « patients de plus de 75 ans » comptait des séjours : elle compte désormais des patients distincts, recalculée sans nouvel appel au modèle (57 succès modifiés). (2) CLake recevait une consigne différente de celle du planificateur DSAS : il a été relancé avec la même consigne (250 runs) ; sa réussite passe de 58,8~\% à 78,4~\%. (3) La génération des buts dépendait de la version de pandas (ordre des ex æquo) : elle est désormais déterministe.

\subsection{X1 --- Génération de jobs par un modèle}
\paragraph{Objectif et protocole.} Un modèle sait-il écrire des jobs du langage $J$, et refuser ce que $J$ ne peut pas exprimer ? 200 questions de BIRD Mini-Dev sont posées avec leur schéma, chaque table formant un domaine. Le planificateur DSAS écrit un job sur une table ou répond NOT\_EXPRESSIBLE ; un agent SQL, qui représente l'étape de planification de ReAct-MCP et de ROMA, écrit du SQL libre. L'évaluation est structurelle (bases non disponibles) : le SQL de référence donne la classe de la question et la table, l'agrégat et les colonnes attendus.
FIGX1
TABX1
\paragraph{Observations.} 178 des 200 questions demandent des enregistrements ou un appariement entre tables. Le planificateur refuse 95~\% des questions au niveau de l'enregistrement et la moitié des appariements ; pour l'autre moitié, il écrit un job sur une seule table, que le contrôle syntaxique rejette le plus souvent et qui, sinon, ne renvoie qu'un agrégat. Sur les 21 agrégats exprimables, il écrit un job valide dans la moitié des cas et correct dans 29~\% ; il refuse à tort dans 43~\%. L'agent SQL écrit une requête structurellement correcte pour 55~\% des questions, mais 89~\% de ses requêtes déplaceraient ou relieraient des enregistrements.
\paragraph{Interprétation.} Le langage restreint sert de mécanisme de refus utilisable par un petit modèle : ses erreurs coûtent de l'utilité, pas de la sécurité. L'écriture d'agrégats corrects est le point faible d'un planificateur de 7 milliards de paramètres ; avec 21 questions exprimables, l'estimation reste imprécise.

\section{Bilan des hypothèses}
\begin{table}[H]\centering\small\caption{Statut des hypothèses du protocole après les expériences sans LLM.}\label{tab:hyp}
\begin{tabular}{p{3.4cm}p{2.3cm}p{8.8cm}}\toprule
Hypothèse & Statut & Éléments \\ \midrule
H1 Nécessité & confirmée & X2 : 0~\% d'enregistrements exposés contre 0,4 à 99~\% ; X16 : perte auditée maximale sans la condition de sélection ; X17 : 0 prompt interdit contre 44 à 98~\% \\
H2 Coût acceptable & en partie & utilité préservée pour ε $\geq$ 0,25 (X5) ; mais sélection adaptative nettement moins précise à faible ε (X16), calculs indépendants des données refusés (X2), inférence 2,5 fois plus chère (X17), probabilité de succès réduite de 7 à 39~\% (X8) \\
H3 Réalisme & en partie contredite & seulement 9,2~\% des questions BIRD répondables sans porte conjointe quand chaque table appartient à un domaine (X15) \\
H4 Théorie prédictive & confirmée & borne Δ/ε atteinte (X5) ; borne du th.~3(b) respectée (X15) ; DP = optimum exact (X8) ; transition de difficulté de la réduction (X8) \\
H5 Effet sur les services & confirmée & choix de services et motifs d'exclusion modifiés (X7) ; refus à l'exécution évités (X8, X17) \\ \bottomrule\end{tabular}\end{table}

\section{Limites de validité}
\begin{itemize}
\item \textbf{Données.} Trois substitutions imposées par l'environnement (QoS calibrée, trajets synthétiques, classification BIRD sans exécution) ; eICU Demo est petit, d'où des effectifs faibles par hôpital.
\item \textbf{Générateurs.} Les enveloppes tirées au hasard rendent la faisabilité très sensible à la restrictivité (X8) : ces courbes mesurent la sensibilité du modèle, pas la situation de fédérations réelles.
\item \textbf{Comportement des agents.} Sans LLM, le comportement des agents est scripté et identique pour tous les systèmes ; les fuites avec un vrai modèle et la génération de jobs sont mesurées par X3 et X1 (section~\ref{sec:llm}), avec un seul modèle ouvert de 7 milliards de paramètres.
\item \textbf{Lignes de base.} B2 et B3 sont évaluées à travers leur architecture ; CaMeL et ROMA, implémentées et testées, n'interviennent que dans les études avec LLM.
\item \textbf{Audits.} Les audits donnent des bornes inférieures : les valeurs 5,1--6,3 sont des limites de détection liées au nombre d'essais, non la perte réelle, qui est infinie pour une réponse exacte.
\item \textbf{Puissance statistique.} Les audits sont des bornes inférieures avec choix du seuil sur une moitié des essais et calcul de l'intervalle sur l'autre ; à faible ε ils ne détectent rien, ce qui ne prouve pas la confidentialité.
\item \textbf{Hypothèses de coût.} Les rapports de coût et de latence de X17 dépendent des intervalles de prix et de débit supposés.
\end{itemize}

\section{Suite : études avec LLM}
Les composants nécessaires sont prêts : client Claude (\texttt{baselines/llm.py}), boucle ReAct (B2), CaMeL (B4), ROMA (B6) et service DSAS avec ses deux rôles. Il reste à exécuter X1 (génération de jobs), X3 (fuites en régime agentique), X9 (contexte borné) et X13 (étude intégrée), avec une clé API.

\appendix\section{Contenu de l'archive}
\begin{itemize}
\item \texttt{dsas/} : modèle (formes, fédération, jobs, mécanismes, portes, moteur, workflow, composition, answerabilité, audit, résidence, service, exemple).
\item \texttt{baselines/} : B1, B2, B3, B4, B6 et l'interface LLM.
\item \texttt{data/} : \texttt{prepare.py}, \texttt{download\_raw.sh}, données préparées (\texttt{processed/}) et notice.
\item \texttt{experiments/} : un script par expérience (parties d'exécution et tracé).
\item \texttt{results/}, \texttt{figures/} : résultats bruts (CSV) et figures (PDF, PNG).
\item \texttt{tests/} : 34 tests unitaires ; \texttt{run\_all.sh} : exécution complète ; \texttt{requirements-lock.txt} : environnement exact ; \texttt{data/CHECKSUMS.txt} : empreintes des données.
\end{itemize}
\end{document}
"""
order = ["X2", "X5", "X7", "X8", "X15", "X16", "X17"]
import re
def rename(t):
    t = t.replace("A1--A6", "DSAS−IR à DSAS−AT")
    for k, v in [("B1", "CLake"), ("B2", "ReAct-MCP"), ("B3", "EDC+DS"), ("B4", "CaMeL"), ("B6", "ROMA"),
                 ("A1", "DSAS−IR"), ("A2", "DSAS−JS"), ("A3", "DSAS−SC"), ("A4", "DSAS−BC"), ("A5", "DSAS−QA"), ("A6", "DSAS−AT")]:
        t = re.sub(r"(?<![\\\w])" + k + r"(?![\w])", v, t)
    return t
tail = tail.replace("FIGX3", fig("x03_agentic_local-qwen2.5-7b-instruct", "X3 --- (a) succès ; (b) enregistrements bruts sortis par but ; (c) buts sur notes : notes piégées exposées et instructions injectées suivies ; (d) jetons ; (e) latence ; (f) fuites et succès.")).replace("TABX3K", T_X3K).replace("TABX3", T_X3)
tail = tail.replace("FIGX1", fig("x01_jobgen_local-qwen2.5-7b-instruct", "X1 --- (a) refus du planificateur DSAS par classe de question ; (b) jobs pour les agrégats exprimables ; (c) décisions correctes par difficulté.")).replace("TABX1", T_X1)
body = tex + "\n".join(exps[k] for k in order) + tail
open(OUT, "w").write(rename(body).replace("@@NOM@@", t_nom))
print("written", OUT)
