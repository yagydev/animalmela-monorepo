'use client';

import React from 'react';
import Link from 'next/link';
import { useTranslation } from '@/lib/useTranslation';
import { 
  AcademicCapIcon, 
  BookOpenIcon, 
  PresentationChartBarIcon,
  UserGroupIcon,
  ClockIcon,
  CheckCircleIcon,
  ArrowRightIcon,
  StarIcon
} from '@heroicons/react/24/outline';

const trainingCategories = [
  {
    title: 'training.cat1t',
    description: 'training.cat1d',
    icon: PresentationChartBarIcon,
    href: '/training/workshops',
    count: 6,
    color: 'bg-blue-500'
  },
  {
    title: 'training.cat2t',
    description: 'training.cat2d',
    icon: BookOpenIcon,
    href: '/schemes',
    count: 14, // cards on /schemes
    color: 'bg-green-500'
  },
  {
    title: 'training.cat3t',
    description: 'training.cat3d',
    icon: AcademicCapIcon,
    href: '/training/tech',
    count: 8,
    color: 'bg-purple-500'
  }
];

const benefits = [
  {
    icon: UserGroupIcon,
    title: 'training.b1t',
    description: 'training.b1d'
  },
  {
    icon: CheckCircleIcon,
    title: 'training.b2t',
    description: 'training.b2d'
  },
  {
    icon: ClockIcon,
    title: 'training.b3t',
    description: 'training.b3d'
  },
  {
    icon: StarIcon,
    title: 'training.b4t',
    description: 'training.b4d'
  }
];

export default function TrainingPage() {
  const { t } = useTranslation();
  return (
    <div className="min-h-screen bg-gray-50">
      {/* Hero Section */}
      <div className="bg-gradient-to-r from-green-600 to-green-800 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
          <div className="text-center">
            <h1 className="text-4xl md:text-6xl font-bold mb-6">
              {t('training.title')}
            </h1>
            <p className="text-xl md:text-2xl mb-8 max-w-3xl mx-auto">
              {t('pages.trainingSub')}
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link
                href="/training/workshops"
                className="px-8 py-3 bg-white text-green-600 rounded-lg font-semibold hover:bg-gray-100 transition-colors"
              >
                {t('training.browse')}
              </Link>
              <Link
                href="/schemes"
                className="px-8 py-3 border-2 border-white text-white rounded-lg font-semibold hover:bg-white hover:text-green-600 transition-colors"
              >
                {t('training.viewSubsidies')}
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Training Categories */}
      <div className="py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-gray-900 mb-4">
              {t('training.categories')}
            </h2>
            <p className="text-xl text-gray-600 max-w-2xl mx-auto">
              {t('training.categoriesSub')}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {trainingCategories.map((category, index) => (
              <Link
                key={index}
                href={category.href}
                className="group bg-white rounded-lg shadow-sm border border-gray-200 p-6 hover:shadow-lg transition-shadow"
              >
                <div className="flex items-center mb-4">
                  <div className={`p-3 rounded-lg ${category.color} text-white mr-4`}>
                    <category.icon className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold text-gray-900 group-hover:text-green-600 transition-colors">
                      {t(category.title)}
                    </h3>
                    <p className="text-sm text-gray-500">
                      {category.count} programs available
                    </p>
                  </div>
                </div>
                <p className="text-gray-600 mb-4">
                  {t(category.description)}
                </p>
                <div className="flex items-center text-green-600 font-medium group-hover:text-green-700">
                  <span>{t('training.explore')}</span>
                  <ArrowRightIcon className="h-4 w-4 ml-2 group-hover:translate-x-1 transition-transform" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Benefits Section */}
      <div className="py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-gray-900 mb-4">
              {t('training.why')}
            </h2>
            <p className="text-xl text-gray-600 max-w-2xl mx-auto">
              {t('training.whySub')}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {benefits.map((benefit, index) => (
              <div key={index} className="text-center">
                <div className="bg-green-100 rounded-full p-4 w-16 h-16 mx-auto mb-4 flex items-center justify-center">
                  <benefit.icon className="h-8 w-8 text-green-600" />
                </div>
                <h3 className="text-lg font-semibold text-gray-900 mb-2">
                  {t(benefit.title)}
                </h3>
                <p className="text-gray-600">
                  {t(benefit.description)}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Call to Action */}
      <div className="bg-green-600 text-white py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-3xl font-bold mb-4">
            {t('training.ctaTitle')}
          </h2>
          <p className="text-xl mb-8 max-w-2xl mx-auto">
            {t('training.ctaBody')}
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link
              href="/training/workshops"
              className="px-8 py-3 bg-white text-green-600 rounded-lg font-semibold hover:bg-gray-100 transition-colors"
            >
              {t('training.start')}
            </Link>
            <Link
              href="/contact"
              className="px-8 py-3 border-2 border-white text-white rounded-lg font-semibold hover:bg-white hover:text-green-600 transition-colors"
            >
              {t('contact')}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
