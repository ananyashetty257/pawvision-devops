#!/usr/bin/env bash
# Deploys the monitoring stack. Requires kube-state-metrics in the "monitoring" namespace.
set -euo pipefail
cd "$(dirname "$0")"
K="kubectl --context ${KUBE_CONTEXT:-kind-devops-cluster}"
NS=pawvision-monitoring
$K create namespace $NS --dry-run=client -o yaml | $K apply -f -
cm() { name=$1; shift; $K -n $NS create configmap "$name" "$@" --dry-run=client -o yaml | $K apply -f -; }
cm prometheus-config --from-file=prometheus.yml --from-file=alert-rules.yml
cm alertmanager-config --from-file=alertmanager.yml
cm webhook-code --from-file=webhook.js
cm grafana-datasource --from-file=datasource.yml=grafana-datasource.yml
cm grafana-provider --from-file=provider.yml=grafana-dashboards.yml
cm grafana-dashboard --from-file=dashboard.json
$K -n $NS get secret grafana-admin >/dev/null 2>&1 || $K -n $NS create secret generic grafana-admin --from-literal=password="$(openssl rand -hex 16)"
$K apply -f stack.yaml
for d in prometheus alertmanager alert-webhook grafana; do $K -n $NS rollout status deployment/$d --timeout=300s; done
