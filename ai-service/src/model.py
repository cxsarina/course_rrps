import torch
import torch.nn as nn

class PrintabilityNet(nn.Module):
    """
    Нейромережа для аналізу 3D моделей
    Вхід: 13 геометричних ознак
    Виходи:
        - матеріал (PLA/PETG/ABS/TPU)
        - infill (регресія)
        - потреба в підтримках (бінарна класифікація)
        - придатність до друку (бінарна класифікація)
    """
    def __init__(self, input_size: int = 14):
        super(PrintabilityNet, self).__init__()

        self.encoder = nn.Sequential(
            nn.Linear(input_size, 128),
            nn.BatchNorm1d(128),
            nn.ReLU(),
            nn.Dropout(0.3),

            nn.Linear(128, 256),
            nn.BatchNorm1d(256),
            nn.ReLU(),
            nn.Dropout(0.3),

            nn.Linear(256, 128),
            nn.BatchNorm1d(128),
            nn.ReLU(),
            nn.Dropout(0.2),

            nn.Linear(128, 64),
            nn.BatchNorm1d(64),
            nn.ReLU(),
        )

        # окрема голова для матеріалу (4 класи)
        self.material_head = nn.Sequential(
            nn.Linear(64, 32),
            nn.ReLU(),
            nn.Linear(32, 4)  # PLA, PETG, ABS, TPU
        )

        # окрема голова для infill (регресія 0-100)
        self.infill_head = nn.Sequential(
            nn.Linear(64, 32),
            nn.ReLU(),
            nn.Linear(32, 1),
            nn.Sigmoid()  # 0-1, потім множимо на 100
        )

        # голова для підтримок (бінарна)
        self.supports_head = nn.Sequential(
            nn.Linear(64, 16),
            nn.ReLU(),
            nn.Linear(16, 1),
            nn.Sigmoid()
        )

        # голова для придатності до друку (бінарна)
        self.printable_head = nn.Sequential(
            nn.Linear(64, 16),
            nn.ReLU(),
            nn.Linear(16, 1),
            nn.Sigmoid()
        )

    def forward(self, x):
        features = self.encoder(x)

        material = self.material_head(features)
        infill = self.infill_head(features) * 100  # 0-100%
        supports = self.supports_head(features)
        printable = self.printable_head(features)

        return {
            "material": material,
            "infill": infill,
            "supports": supports,
            "printable": printable
        }