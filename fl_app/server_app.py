"""ServerApp entry point. Runs MonitoringFedAvg for the configured rounds."""

from flwr.app import ArrayRecord, ConfigRecord, Context
from flwr.serverapp import Grid, ServerApp

from fl_app.task import create_model, ensure_dataset_ready
from fl_core import MonitoringFedAvg

app = ServerApp()


@app.main()
def main(grid: Grid, context: Context) -> None:
    """Start federated averaging and write round/client events to JSONL."""
    run_config = context.run_config
    dataset_name = str(run_config.get("dataset-name", "mnist"))
    num_rounds = int(run_config["num-server-rounds"])

    ensure_dataset_ready(dataset_name=dataset_name)
    net = create_model(dataset_name=dataset_name)

    strategy = MonitoringFedAvg(
        event_log_path=str(run_config.get("event-log", "artifacts/fl_events.jsonl")),
        min_available_nodes=2,
    )
    strategy.start(
        grid=grid,
        initial_arrays=ArrayRecord.from_torch_state_dict(net.state_dict()),
        num_rounds=num_rounds,
        train_config=ConfigRecord(
            {
                "lr": float(run_config["lr"]),
                "local-epochs": int(run_config["local-epochs"]),
            }
        ),
        evaluate_config=ConfigRecord({}),
    )