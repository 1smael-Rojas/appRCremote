/*
 * RC Car Bluetooth Control System
 * 
 * Hardware:
 * - Arduino Uno
 * - L293D HW-130 Shield (Adafruit Motor Shield V1)
 *   - DC Motor M3 connected to M3 channel
 *   - DC Motor M4 connected to M4 channel
 *   - Servo MG90S connected to Servo 1 header (Pin 9)
 * - HC-05 Bluetooth Module
 *   - TXD connected to Arduino Pin 2 (SoftwareSerial RX)
 *   - RXD connected to Arduino Pin A0 via voltage divider (SoftwareSerial TX)
 *   - VCC connected to 5V
 *   - GND connected to GND
 * - Headlight & Taillight LEDs (Pines A1-A4 para evitar conflictos con el shield)
 *   - Front Left LED  -> Pin A1 (via 220Ω resistor)
 *   - Front Right LED -> Pin A2 (via 220Ω resistor)
 *   - Rear Left LED   -> Pin A3 (via 220Ω resistor)
 *   - Rear Right LED  -> Pin A4 (via 220Ω resistor)
 * 
 * Bluetooth Commands (Must end with ';'):
 * 1. Progressive Control Command:
 *    - Format: C,speed,angle;
 *      - speed: Integer from -255 to 255 (positive is forward, negative is backward, 0 is stop)
 *      - angle: Integer from 62 (fully left) to 118 (fully right), 90 is center.
 *      - Example: C,255,90; (Full Forward, Straight)
 *      - Example: C,-120,118; (Backward speed 120, steer right)
 * 
 * 2. Lights Control Commands:
 *    - LF_ON;  : Turn front headlights ON
 *    - LF_OFF; : Turn front headlights OFF
 *    - LR_ON;  : Turn rear taillights ON
 *    - LR_OFF; : Turn rear taillights OFF
 * 
 * 3. Legacy / Digital Commands (Fallback):
 *    - F, B, L, R, FL, FR, BL, BR, S
 *    - V1, V2, V3 (Legacy Speed control)
 */

#include <AFMotor.h>
#include <Servo.h>
#include <SoftwareSerial.h>

// Software Serial Configuration
const int RX_PIN = 2;   // Software RX -> connects to HC-05 TXD
const int TX_PIN = A0;  // Software TX -> connects to HC-05 RXD (via voltage divider)
SoftwareSerial bluetooth(RX_PIN, TX_PIN);

// DC Motors on L293D channels M3 and M4
AF_DCMotor motor3(3);
AF_DCMotor motor4(4);

// Servo on Pin 9 (Servo 1 header on L293D Shield)
Servo steerServo;
const int SERVO_PIN = 9;

// Servo Direction Angles (Updated for 62° - 118° range)
const int ANGLE_LEFT   = 62;
const int ANGLE_CENTER = 90;
const int ANGLE_RIGHT  = 118;

// Speed Constants (PWM)
const int SPEED_50  = 130;
const int SPEED_75  = 190;
const int SPEED_100 = 255;

// LED Pin Configuration (Pines analógicos utilizados como salidas digitales para evitar colisión de hardware)
const int PIN_LF_L = A1;  // Front Left LED
const int PIN_LF_R = A2;  // Front Right LED
const int PIN_LR_L = A3;  // Rear Left LED
const int PIN_LR_R = A4;  // Rear Right LED

// Global Control Variables
int currentSpeed = SPEED_100; // Defaults to max speed for legacy mode
String inputBuffer = "";      // Stores incoming serial commands

void setup() {
  // Initialize hardware serial for USB debugging
  Serial.begin(9600);
  
  // Initialize software serial for Bluetooth (HC-05 default is 9600 baud)
  bluetooth.begin(9600);
  
  // Initialize Servo
  steerServo.attach(SERVO_PIN);
  steerServo.write(ANGLE_CENTER);
  
  // Initialize Motors
  motor3.setSpeed(currentSpeed);
  motor3.run(RELEASE);
  motor4.setSpeed(currentSpeed);
  motor4.run(RELEASE);

  // Initialize LED Pins
  pinMode(PIN_LF_L, OUTPUT);
  pinMode(PIN_LF_R, OUTPUT);
  pinMode(PIN_LR_L, OUTPUT);
  pinMode(PIN_LR_R, OUTPUT);

  // Set default lights state to OFF
  digitalWrite(PIN_LF_L, LOW);
  digitalWrite(PIN_LF_R, LOW);
  digitalWrite(PIN_LR_L, LOW);
  digitalWrite(PIN_LR_R, LOW);
  
  Serial.println("RC Car Bluetooth Control System v1.7.0 initialized successfully!");
  Serial.println("Ready to receive commands...");
}

void loop() {
  // Read incoming characters from Bluetooth
  while (bluetooth.available() > 0) {
    char c = (char)bluetooth.read();
    
    // Command delimiter can be newline, carriage return, or semicolon ';'
    if (c == '\n' || c == '\r' || c == ';') {
      if (inputBuffer.length() > 0) {
        processCommand(inputBuffer);
        inputBuffer = ""; // Clear buffer for next command
      }
    } else {
      // Append characters (ignore spaces at the beginning of commands)
      if (!(inputBuffer.length() == 0 && isspace(c))) {
        inputBuffer += c;
      }
    }
  }

  // Also allow debugging commands via USB Serial Monitor
  while (Serial.available() > 0) {
    char c = (char)Serial.read();
    if (c == '\n' || c == '\r' || c == ';') {
      if (inputBuffer.length() > 0) {
        processCommand(inputBuffer);
        inputBuffer = "";
      }
    } else {
      inputBuffer += c;
    }
  }
}

// Set speed of both DC motors
void updateMotorSpeed(int speedVal) {
  currentSpeed = speedVal;
  motor3.setSpeed(currentSpeed);
  motor4.setSpeed(currentSpeed);
  Serial.print("Legacy speed updated to: ");
  Serial.println(currentSpeed);
}

// Process the parsed command string
void processCommand(String cmd) {
  cmd.trim(); // Clean trailing/leading whitespace
  if (cmd.length() == 0) return;

  Serial.print("Received: ");
  Serial.println(cmd);

  // 1. Lights Control System
  if (cmd == "LF_ON") {
    digitalWrite(PIN_LF_L, HIGH);
    digitalWrite(PIN_LF_R, HIGH);
    Serial.println("Headlights: ON");
    return;
  }
  else if (cmd == "LF_OFF") {
    digitalWrite(PIN_LF_L, LOW);
    digitalWrite(PIN_LF_R, LOW);
    Serial.println("Headlights: OFF");
    return;
  }
  else if (cmd == "LR_ON") {
    digitalWrite(PIN_LR_L, HIGH);
    digitalWrite(PIN_LR_R, HIGH);
    Serial.println("Taillights: ON");
    return;
  }
  else if (cmd == "LR_OFF") {
    digitalWrite(PIN_LR_L, LOW);
    digitalWrite(PIN_LR_R, LOW);
    Serial.println("Taillights: OFF");
    return;
  }

  // 2. Check if it's the progressive control protocol: "C,speed,angle"
  if (cmd.startsWith("C,")) {
    // Parse speed and angle values
    int commaIndex = cmd.indexOf(',', 2);
    if (commaIndex > 0) {
      String speedStr = cmd.substring(2, commaIndex);
      String angleStr = cmd.substring(commaIndex + 1);
      
      int targetSpeed = speedStr.toInt();
      int targetAngle = angleStr.toInt();

      // Constrain inputs to safety bounds (Updated for 62° - 118° steering range)
      targetSpeed = constrain(targetSpeed, -255, 255);
      targetAngle = constrain(targetAngle, ANGLE_LEFT, ANGLE_RIGHT);

      // Apply steering servo angle
      steerServo.write(targetAngle);

      // Apply speed and direction to DC motors M3 and M4
      if (targetSpeed > 0) {
        motor3.setSpeed(targetSpeed);
        motor4.setSpeed(targetSpeed);
        motor3.run(FORWARD);
        motor4.run(FORWARD);
      } 
      else if (targetSpeed < 0) {
        motor3.setSpeed(abs(targetSpeed));
        motor4.setSpeed(abs(targetSpeed));
        motor3.run(BACKWARD);
        motor4.run(BACKWARD);
      } 
      else {
        motor3.run(RELEASE);
        motor4.run(RELEASE);
      }

      Serial.print("Progressive -> Speed: ");
      Serial.print(targetSpeed);
      Serial.print(", Angle: ");
      Serial.println(targetAngle);
      return;
    }
  }

  // 3. Legacy / Digital Commands (Fallback)
  if (cmd == "V1") {
    updateMotorSpeed(SPEED_50);
    return;
  } 
  else if (cmd == "V2") {
    updateMotorSpeed(SPEED_75);
    return;
  } 
  else if (cmd == "V3") {
    updateMotorSpeed(SPEED_100);
    return;
  }

  if (cmd == "F") {
    steerServo.write(ANGLE_CENTER);
    motor3.setSpeed(currentSpeed);
    motor4.setSpeed(currentSpeed);
    motor3.run(FORWARD);
    motor4.run(FORWARD);
  } 
  else if (cmd == "B") {
    steerServo.write(ANGLE_CENTER);
    motor3.setSpeed(currentSpeed);
    motor4.setSpeed(currentSpeed);
    motor3.run(BACKWARD);
    motor4.run(BACKWARD);
  } 
  else if (cmd == "L") {
    steerServo.write(ANGLE_LEFT);
    motor3.run(RELEASE);
    motor4.run(RELEASE);
  } 
  else if (cmd == "R") {
    steerServo.write(ANGLE_RIGHT);
    motor3.run(RELEASE);
    motor4.run(RELEASE);
  } 
  else if (cmd == "FL") {
    steerServo.write(ANGLE_LEFT);
    motor3.setSpeed(currentSpeed);
    motor4.setSpeed(currentSpeed);
    motor3.run(FORWARD);
    motor4.run(FORWARD);
  } 
  else if (cmd == "FR") {
    steerServo.write(ANGLE_RIGHT);
    motor3.setSpeed(currentSpeed);
    motor4.setSpeed(currentSpeed);
    motor3.run(FORWARD);
    motor4.run(FORWARD);
  } 
  else if (cmd == "BL") {
    steerServo.write(ANGLE_LEFT);
    motor3.setSpeed(currentSpeed);
    motor4.setSpeed(currentSpeed);
    motor3.run(BACKWARD);
    motor4.run(BACKWARD);
  } 
  else if (cmd == "BR") {
    steerServo.write(ANGLE_RIGHT);
    motor3.setSpeed(currentSpeed);
    motor4.setSpeed(currentSpeed);
    motor3.run(BACKWARD);
    motor4.run(BACKWARD);
  } 
  else if (cmd == "S") {
    steerServo.write(ANGLE_CENTER);
    motor3.run(RELEASE);
    motor4.run(RELEASE);
  } 
  else {
    Serial.print("Unknown Command: ");
    Serial.println(cmd);
  }
}
