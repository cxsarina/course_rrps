import torch
import torch.nn as nn
import torch.optim as optim
from torch.utils.data import Dataset, DataLoader
import numpy as np
import pandas as pd
from pathlib import Path
from sklearn.preprocessing import StandardScaler
from sklearn.model_selection import train_test_split
import joblib
from .model import PrintabilityNet

DATA_DIR = Path(__file__).parent.parent / "data"
MODELS_DIR = Path(__file__).parent.parent / "models"

MATERIAL_LABELS = {"PLA": 0, "PETG": 1, "ABS": 2, "TPU": 3}
MATERIAL_NAMES = {v: k for k, v in MATERIAL_LABELS.items()}

FEATURE_COLUMNS = [
    "size_x", "size_y", "size_z",
    "volume", "surface_area",
    "vertex_count", "face_count",
    "min_wall_thickness", "overhang_ratio",
    "is_watertight", "weight_pla",
    "complexity_score", "aspect_ratio",
    "has_isolated_overhangs"
]

class PrintDataset(Dataset):
    def __init__(self, features, material_labels, infill_labels,
                 supports_labels, printable_labels):
        self.features = torch.FloatTensor(features)
        self.material = torch.LongTensor(material_labels)
        self.infill = torch.FloatTensor(infill_labels).unsqueeze(1)
        self.supports = torch.FloatTensor(supports_labels).unsqueeze(1)
        self.printable = torch.FloatTensor(printable_labels).unsqueeze(1)

    def __len__(self):
        return len(self.features)

    def __getitem__(self, idx):
        return {
            "features": self.features[idx],
            "material": self.material[idx],
            "infill": self.infill[idx],
            "supports": self.supports[idx],
            "printable": self.printable[idx],
        }

def train_model(csv_path: str = None, epochs: int = 50, batch_size: int = 64):
    MODELS_DIR.mkdir(exist_ok=True)

    # завантаження даних
    if csv_path is None:
        csv_path = DATA_DIR / "features.csv"

    print(f"Завантажуємо дані з {csv_path}")
    df = pd.read_csv(csv_path)
    print(f"Завантажено {len(df)} записів")

    # підготовка ознак
    X = df[FEATURE_COLUMNS].values.astype(np.float32)
    y_material = df["material"].map(MATERIAL_LABELS).values
    y_infill = df["infill"].values.astype(np.float32)
    y_supports = df["needs_supports"].values.astype(np.float32)
    y_printable = df["is_printable"].values.astype(np.float32)

    # нормалізація
    scaler = StandardScaler()
    X_scaled = scaler.fit_transform(X)
    joblib.dump(scaler, MODELS_DIR / "scaler.pkl")
    print("Scaler збережено")

    # розділення на train/val
    (X_train, X_val,
     ym_train, ym_val,
     yi_train, yi_val,
     ys_train, ys_val,
     yp_train, yp_val) = train_test_split(
        X_scaled, y_material, y_infill, y_supports, y_printable,
        test_size=0.2, random_state=42
    )

    train_dataset = PrintDataset(X_train, ym_train, yi_train, ys_train, yp_train)
    val_dataset = PrintDataset(X_val, ym_val, yi_val, ys_val, yp_val)

    train_loader = DataLoader(train_dataset, batch_size=batch_size, shuffle=True)
    val_loader = DataLoader(val_dataset, batch_size=batch_size)

    # модель
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print(f" Використовуємо: {device}")

    model = PrintabilityNet(input_size=len(FEATURE_COLUMNS)).to(device)

    # функції втрат
    material_criterion = nn.CrossEntropyLoss()
    infill_criterion = nn.MSELoss()
    supports_criterion = nn.BCELoss()
    printable_criterion = nn.BCELoss()

    optimizer = optim.Adam(model.parameters(), lr=0.001, weight_decay=1e-4)
    scheduler = optim.lr_scheduler.ReduceLROnPlateau(optimizer, patience=5)

    best_val_loss = float('inf')

    print("\nТриває навчання...")
    for epoch in range(epochs):
        # навчання
        model.train()
        train_loss = 0
        for batch in train_loader:
            features = batch["features"].to(device)
            material = batch["material"].to(device)
            infill = batch["infill"].to(device)
            supports = batch["supports"].to(device)
            printable = batch["printable"].to(device)

            optimizer.zero_grad()
            outputs = model(features)

            # сумарна втрата
            loss = (
                material_criterion(outputs["material"], material) * 1.0 +
                infill_criterion(outputs["infill"], infill) / 1000 * 0.5 +
                supports_criterion(outputs["supports"], supports) * 0.5 +
                printable_criterion(outputs["printable"], printable) * 0.5
            )

            loss.backward()
            optimizer.step()
            train_loss += loss.item()

        # валідація
        model.eval()
        val_loss = 0
        correct_material = 0
        total = 0

        with torch.no_grad():
            for batch in val_loader:
                features = batch["features"].to(device)
                material = batch["material"].to(device)
                infill = batch["infill"].to(device)
                supports = batch["supports"].to(device)
                printable = batch["printable"].to(device)

                outputs = model(features)
                loss = (
                    material_criterion(outputs["material"], material) * 1.0 +
                    infill_criterion(outputs["infill"], infill) / 1000 * 0.5 +
                    supports_criterion(outputs["supports"], supports) * 0.5 +
                    printable_criterion(outputs["printable"], printable) * 0.5
                )
                val_loss += loss.item()

                # точність матеріалу
                _, predicted = outputs["material"].max(1)
                correct_material += predicted.eq(material).sum().item()
                total += material.size(0)

        avg_train = train_loss / len(train_loader)
        avg_val = val_loss / len(val_loader)
        material_acc = 100 * correct_material / total
        scheduler.step(avg_val)

        print(f"Epoch {epoch+1:3d}/{epochs} | "
              f"Train: {avg_train:.4f} | "
              f"Val: {avg_val:.4f} | "
              f"Material Acc: {material_acc:.1f}%")

        # зберігаємо найкращу модель
        if avg_val < best_val_loss:
            best_val_loss = avg_val
            torch.save(model.state_dict(), MODELS_DIR / "best_model.pt")
            print(f" Збережено найкращу модель!")

    print(f"\nНавчання завершено! Найкраща val loss: {best_val_loss:.4f}")
    return model

if __name__ == "__main__":
    train_model()