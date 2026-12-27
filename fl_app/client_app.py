"""ClientApp: runs SimpleCNN on MNIST/CIFAR-10 partitions with telemetry."""

from flwr.app import ArrayRecord, Context, Message, MetricRecord, RecordDict
from flwr.clientapp import ClientApp

from fl_app.task import (
    create_model,
    evaluate_model,
    get_device,
    load_data,
    train_model,
)
from fl_core.telemetry import TelemetryCollector

app = ClientApp()
_COLLECTORS: dict[int, TelemetryCollector] = {}


def _get_collector(node_id: int) -> TelemetryCollector:
    if node_id not in _COLLECTORS:
        _COLLECTORS[node_id] = TelemetryCollector(node_id=node_id)
    return _COLLECTORS[node_id]


def _client_config(context: Context) -> tuple[int, int, str, str, float, int]:
    run_config = context.run_config
    node_config = context.node_config
    partition_id = int(node_config.get("partition-id", 0))
    num_partitions = int(
        node_config.get("num-partitions", run_config.get("num-clients", 10))
    )
    dataset_name = str(run_config.get("dataset-name", "mnist"))
    partition_type = str(run_config.get("partition-type", "non-iid"))
    alpha = float(run_config.get("dirichlet-alpha", 0.3))
    batch_size = int(run_config.get("batch-size", 32))
    return partition_id, num_partitions, dataset_name, partition_type, alpha, batch_size


@app.train()
def train(msg: Message, context: Context) -> Message:
    (
        partition_id,
        num_partitions,
        dataset_name,
        partition_type,
        alpha,
        batch_size,
    ) = _client_config(context)
    config = msg.content["config"]
    device = get_device()

    net = create_model(dataset_name=dataset_name)
    net.load_state_dict(msg.content["arrays"].to_torch_state_dict(), strict=True)
    trainloader, _ = load_data(
        partition_id,
        num_partitions,
        dataset_name=dataset_name,
        partition_type=partition_type,
        alpha=alpha,
        batch_size=batch_size,
    )

    collector = _get_collector(partition_id)
    collector.start_step()
    loss, accuracy, num_examples = train_model(
        net,
        trainloader,
        epochs=int(config["local-epochs"]),
        lr=float(config["lr"]),
        device=device,
    )
    telemetry = collector.collect(phase="train")

    metrics = MetricRecord(
        {
            "loss": loss,
            "accuracy": accuracy,
            "num-examples": num_examples,
            "partition-id": partition_id,
            **telemetry,
        }
    )
    content = RecordDict(
        {
            "arrays": ArrayRecord.from_torch_state_dict(net.state_dict()),
            "metrics": metrics,
        }
    )
    return Message(content=content, reply_to=msg)


@app.evaluate()
def evaluate(msg: Message, context: Context) -> Message:
    (
        partition_id,
        num_partitions,
        dataset_name,
        partition_type,
        alpha,
        batch_size,
    ) = _client_config(context)
    device = get_device()

    net = create_model(dataset_name=dataset_name)
    net.load_state_dict(msg.content["arrays"].to_torch_state_dict(), strict=True)
    _, valloader = load_data(
        partition_id,
        num_partitions,
        dataset_name=dataset_name,
        partition_type=partition_type,
        alpha=alpha,
        batch_size=batch_size,
    )

    collector = _get_collector(partition_id)
    collector.start_step()
    loss, accuracy, num_examples = evaluate_model(net, valloader, device=device)
    telemetry = collector.collect(phase="evaluate")

    metrics = MetricRecord(
        {
            "loss": loss,
            "accuracy": accuracy,
            "num-examples": num_examples,
            "partition-id": partition_id,
            **telemetry,
        }
    )
    return Message(content=RecordDict({"metrics": metrics}), reply_to=msg)