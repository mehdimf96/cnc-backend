import {
  registerDecorator,
  ValidationOptions,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';
import { parseJalaliDateString } from '../jalali-date';

@ValidatorConstraint({ name: 'isJalaliDateString', async: false })
export class IsJalaliDateStringConstraint implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    return typeof value === 'string' && parseJalaliDateString(value) !== null;
  }

  defaultMessage(): string {
    return 'enteredAt must be a valid Jalali date in YYYY/MM/DD format';
  }
}

export function IsJalaliDateString(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      target: object.constructor,
      propertyName,
      options: validationOptions,
      constraints: [],
      validator: IsJalaliDateStringConstraint,
    });
  };
}
