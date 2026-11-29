import signal
import threading
import time
import torch
import flwr as fl
from flwr.server import ServerConfig
from flwr.server.strategy import FedAvg

from client import FlowerNodeClient
from dataset import FederatedDatasetPipeline
from model import SimpleCNN

# Bỏ qua đăng ký signal ở các luồng phụ để tránh lỗi ValueError trên Python
_orig_signal = signal.signal
def _thread_safe_signal(signalnum, handler):
    if threading.current_thread() is not threading.main_thread():
        return signal.SIG_DFL
    return _orig_signal(signalnum, handler)
signal.signal = _thread_safe_signal

NUM_CLIENTS = 10
NUM_ROUNDS = 5
SERVER_ADDRESS = "127.0.0.1:8080"


def weighted_average(metrics: list[tuple[int, dict]]) -> dict:
    """Tổng hợp chỉ số accuracy có trọng số từ các Clients gửi về."""
    total_examples = sum(num_examples for num_examples, _ in metrics)
    weighted_acc = sum(num_examples * m["val_accuracy"] for num_examples, m in metrics)
    return {"val_accuracy": weighted_acc / max(1, total_examples)}


def start_client_node(client_id: int, pipeline: FederatedDatasetPipeline, device: torch.device) -> None:
    """Khởi chạy một Client kết nối tới FL Server cục bộ."""
    time.sleep(2)  # Chờ Server khởi động xong trước khi kết nối
    trainloader, valloader = pipeline.get_client_dataloaders(client_id)
    net = SimpleCNN(dataset_name=pipeline.dataset_name, num_classes=pipeline.num_classes)
    client = FlowerNodeClient(client_id, net, trainloader, valloader, device).to_client()
    fl.client.start_client(server_address=SERVER_ADDRESS, client=client)


def main():
    # 1. Khởi tạo Dataset Pipeline
    pipeline = FederatedDatasetPipeline(
        dataset_name="mnist",
        num_clients=NUM_CLIENTS,
        partition_type="non-iid",
        alpha=0.3,
        batch_size=32,
    )

    print("=== PHÂN BỐ DỮ LIỆU NON-IID (ALPHA=0.3) TRÊN CÁC NODE ===")
    for cid, dist in pipeline.get_distribution_summary().items():
        print(f"Node {cid:02d} (Tổng: {sum(dist.values()):4d} mẫu): {dist}")

    # 2. Cấu hình chiến lược FedAvg cho Server
    strategy = FedAvg(
        fraction_fit=0.6,
        fraction_evaluate=1.0,
        min_fit_clients=2,
        min_available_clients=NUM_CLIENTS,
        evaluate_metrics_aggregation_fn=weighted_average,
    )

    # 3. Khởi chạy các Client Nodes ở luồng nền
    print("\n=== BẮT ĐẦU HUẤN LUYỆN FEDERATED LEARNING ===")
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    for cid in range(NUM_CLIENTS):
        t = threading.Thread(
            target=start_client_node,
            args=(cid, pipeline, device),
            daemon=True,
        )
        t.start()

    # 4. Chạy Server trực tiếp trên luồng chính (Main Thread)
    fl.server.start_server(
        server_address=SERVER_ADDRESS,
        config=ServerConfig(num_rounds=NUM_ROUNDS),
        strategy=strategy,
    )
    print("\n=== HOÀN TẤT HUẤN LUYỆN 5 ROUNDS ===")


if __name__ == "__main__":
    main()