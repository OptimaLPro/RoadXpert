import { useState } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

const performanceLevels = [
  {
    id: "unlimited",
    label: "Unlimited",
    description: "Max accuracy and features – ideal for powerful devices",
    badge: "High-end",
    badgeColor: "bg-green-100 text-green-800",
  },
  {
    id: "amazing",
    label: "Amazing",
    description: "Great balance between speed and accuracy",
    badge: "Recommended",
    badgeColor: "bg-blue-100 text-blue-800",
  },
  {
    id: "normal",
    label: "Normal",
    description: "Light mode for older phones – faster but limited",
    badge: "Legacy devices",
    badgeColor: "bg-yellow-100 text-yellow-800",
  },
];

export default function ModelPerformanceSelector({ value, onChange }) {
  const [selected, setSelected] = useState(value || "amazing");

  const handleChange = (newValue) => {
    setSelected(newValue);
    onChange?.(newValue);
  };

  return (
    <>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">
            Model Performance
          </h1>
          <p className="mt-1 text-gray-600">
            Choose the model’s processing strength based on your device
            capabilities{" "}
          </p>
        </div>
      </div>

      <Card>
        <CardContent className="pt-6">
          <RadioGroup
            value={selected}
            onValueChange={handleChange}
            className="space-y-4"
          >
            {performanceLevels.map((level) => (
              <div key={level.id} className="flex items-start gap-4">
                <RadioGroupItem value={level.id} />
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Label className="text-base font-medium">
                      {level.label}
                    </Label>
                    <Badge className={level.badgeColor}>{level.badge}</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {level.description}
                  </p>
                </div>
              </div>
            ))}
          </RadioGroup>
        </CardContent>
      </Card>
    </>
  );
}
