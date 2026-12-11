import type { ProductionStageName, StaffDepartment } from "@prisma/client";

export const productionStageLabels: Record<ProductionStageName, string> = {
  MOCKUP: "Mockup",
  PRINTING: "Printing",
  PRESSING: "Pressing",
  CUTTING: "Cutting",
  SEWING: "Sewing",
  QUALITY_CHECK: "Quality Check",
  PACKAGING_DELIVERY: "Packaging / Delivery",
};

export const departmentByStage: Record<ProductionStageName, StaffDepartment> = {
  MOCKUP: "DESIGN",
  PRINTING: "PRINTING",
  PRESSING: "PRESSING",
  CUTTING: "CUTTING",
  SEWING: "SEWING",
  QUALITY_CHECK: "QUALITY_CONTROL",
  PACKAGING_DELIVERY: "PACKAGING_DELIVERY",
};

export const departmentLabels: Record<StaffDepartment, string> = {
  DESIGN: "Design",
  PRINTING: "Printing",
  PRESSING: "Pressing",
  CUTTING: "Cutting",
  SEWING: "Sewing",
  QUALITY_CONTROL: "Quality Control",
  PACKAGING_DELIVERY: "Packaging / Delivery",
};
