#!/usr/bin/env bash
# Downloads the raw sources into data/raw (GitHub mirrors), then converts eICU Demo (.fst) with R.
set -e
cd "$(dirname "$0")/raw"
curl -sL -o synthea_covid10k.zip https://raw.githubusercontent.com/synthetichealth/synthea-sample-data/main/downloads/10k_synthea_covid19_csv.zip
curl -sL -o mob_europe.zip https://raw.githubusercontent.com/ActiveConclusion/COVID19_mobility/master/google_reports/mobility_report_europe.zip
curl -sL -o bird_mini_dev_prompt.jsonl https://raw.githubusercontent.com/bird-bench/mini_dev/main/finetuning/inference/mini_dev_prompt.jsonl
curl -sL -o jhu_confirmed_global.csv https://raw.githubusercontent.com/CSSEGISandData/COVID-19/master/csse_covid_19_data/csse_covid_19_time_series/time_series_covid19_confirmed_global.csv
mkdir -p eicu_demo && cd eicu_demo
for t in patient hospital lab diagnosis note apachepatientresult; do
  curl -sL -o $t.fst https://raw.githubusercontent.com/eth-mds/eicu-demo/main/inst/extdata/$t.fst
done
Rscript -e 'library(fst); for (t in c("patient","hospital","lab","diagnosis","note","apachepatientresult")) write.csv(read_fst(paste0(t,".fst")), paste0(t,".csv"), row.names=FALSE)'
# Alternatively, download the CSV files directly from PhysioNet (open access):
# https://physionet.org/content/eicu-crd-demo/2.0.1/
