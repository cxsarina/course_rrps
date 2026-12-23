import prisma from '../utils/prisma'

interface PriceCalculationInput {
  filamentUsedG: number        // вага пластику зі слайсера
  estimatedTimeMinutes: number // час друку зі слайсера
  complexityScore: number      // складність з AI (0-1)
  pricePerGram: number         // ціна філаменту за грам
  quantity: number             // кількість копій
}

interface PriceCalculationResult {
  materialCost: number         // вартість матеріалу
  timeCost: number             // вартість часу (електрика + амортизація)
  complexityFee: number        // надбавка за складність
  subtotal: number             // сума без прибутку
  markup: number               // прибуток
  total: number                // фінальна ціна
  totalWithQuantity: number    // ціна × кількість
  breakdown: {                 // детальний розбір
    weightG: number
    timeHours: number
    complexityPercent: number
    pricePerGram: number
    pricePerHour: number
    markupPercent: number
  }
}

export const calculatePrice = async (
  input: PriceCalculationInput
): Promise<PriceCalculationResult | null> => {
  try {
    const settings = await prisma.priceSettings.findFirst({
      orderBy: { updatedAt: 'desc' }
    })

    if (!settings) {
      console.error('Налаштування ціноутворення не знайдено')
      return null
    }

    const {
      pricePerHour,
      markupPercent,
      complexityMarkup,
      timeMarginPercent,
      electricityPerHour,
    } = settings

    const timeWithMargin = input.estimatedTimeMinutes * (1 + timeMarginPercent / 100)
    const timeHours = timeWithMargin / 60

    const materialCost = input.filamentUsedG * input.pricePerGram
    const timeCost = timeHours * (pricePerHour + electricityPerHour)

    const complexityPercent = input.complexityScore * complexityMarkup * 100
    const complexityFee = (materialCost + timeCost) * (input.complexityScore * complexityMarkup)

    const subtotal = materialCost + timeCost + complexityFee
    const markup = subtotal * (markupPercent / 100)

    const total = Math.round(subtotal + markup)       
    const totalWithQuantity = total * input.quantity 
    return {
      materialCost: Math.round(materialCost),
      timeCost: Math.round(timeCost),
      complexityFee: Math.round(complexityFee),
      subtotal: Math.round(subtotal),
      markup: Math.round(markup),
      total,                  
      totalWithQuantity,
      breakdown: {
        weightG: input.filamentUsedG,
        timeHours: Math.round(timeHours * 10) / 10,
        complexityPercent: Math.round(complexityPercent),
        pricePerGram: input.pricePerGram,
        pricePerHour,
        markupPercent,
      }
    }
  } catch (error) {
    console.error('Помилка розрахунку ціни:', error)
    return null
  }
}